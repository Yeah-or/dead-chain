// Run from the game root on macOS after npm ci: swift tools/render-share-cards.swift
// Cards are static. Player names, metrics and scores belong in the share text.
import AppKit
import CoreText

let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let destination = root.appendingPathComponent("public/cards")
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)

func font(_ weight: Int) -> CGFont {
    let path = "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-\(weight)-normal.woff"
    for directory in [root, root.deletingLastPathComponent()] {
        if let data = CGDataProvider(url: directory.appendingPathComponent(path) as CFURL),
           let face = CGFont(data) { return face }
    }
    fatalError("Run npm ci to install the game's Barlow Condensed typefaces.")
}
let faces = [600: font(600), 800: font(800), 900: font(900)]
func image(_ name: String) -> CGImage {
    let url = root.appendingPathComponent("src/" + name)
    if name.hasSuffix(".jpg") {
        return CGImageSourceCreateImageAtIndex(CGImageSourceCreateWithURL(url as CFURL, nil)!, 0, nil)!
    }
    // Keep Pip's original vector artwork, without the square favicon tile.
    let svg = try! String(contentsOf: url, encoding: .utf8)
        .replacingOccurrences(of: #"<rect [^>]+/>"#, with: "", options: .regularExpression)
        .replacingOccurrences(of: #"width="64" height="64""#, with: #"width="960" height="960""#)
        .replacingOccurrences(of: #"width="960" height="208""#, with: #"width="1920" height="416""#)
    let source = NSImage(data: Data(svg.utf8))!
    return NSBitmapImageRep(data: source.tiffRepresentation!)!.cgImage!
}
let scene = image("cover.jpg"), logo = image("dead-chain.svg"), pip = image("pip-mark.svg")
let white = 0xf5fcff, ice = 0x6feaff, mint = 0x8cffe4, gold = 0xffcc5a
let space = CGColorSpace(name: CGColorSpace.sRGB)!
let bounds = CGRect(x: 0, y: 0, width: 1200, height: 630)
func ink(_ rgb: Int, _ alpha: CGFloat = 1) -> CGColor {
    let channels = [16, 8, 0].map { CGFloat((rgb >> $0) & 255) / 255 }
    return CGColor(colorSpace: space, components: channels + [alpha])!
}
func canvas(_ scale: Int) -> CGContext {
    CGContext(data: nil, width: 1200*scale, height: 630*scale, bitsPerComponent: 8,
              bytesPerRow: 0, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
}
func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }
func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> CGRect {
    CGRect(x: x-r, y: y-r, width: 2*r, height: 2*r)
}

// Lay out in logical pixels with a top-left origin. Supersample the typography
// and vector ornaments at 2x before the single final JPEG encode.
struct Poster {
    let g = canvas(2)
    init() {
        g.translateBy(x: 0, y: 1260)
        g.scaleBy(x: 2, y: -2)
        g.interpolationQuality = .high
        g.setFillColor(ink(0x050c21))
        g.fill(bounds)
    }
    func draw(_ image: CGImage, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat) {
        let h = w * CGFloat(image.height) / CGFloat(image.width)
        g.saveGState()
        g.translateBy(x: x, y: y+h)
        g.scaleBy(x: 1, y: -1)
        g.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        g.restoreGState()
    }
    func wash(_ start: CGPoint, _ end: CGPoint, _ stops: [CGColor]) {
        let gradient = CGGradient(colorsSpace: space, colors: stops as CFArray, locations: nil)!
        g.drawLinearGradient(gradient, start: start, end: end, options: [.drawsBeforeStartLocation,.drawsAfterEndLocation])
    }
    func light(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ rgb: Int, _ alpha: CGFloat) {
        let gradient = CGGradient(colorsSpace: space, colors: [ink(rgb,alpha),ink(rgb,0)] as CFArray, locations: nil)!
        let c = point(x,y)
        g.drawRadialGradient(gradient, startCenter: c, startRadius: 0, endCenter: c, endRadius: r, options: [])
    }
    func line(_ a: CGPoint, _ b: CGPoint, _ color: CGColor, _ width: CGFloat = 1) {
        g.setStrokeColor(color)
        g.setLineWidth(width)
        g.move(to: a)
        g.addLine(to: b)
        g.strokePath()
    }
    func fill(_ points: [CGPoint], _ color: CGColor) {
        g.addLines(between: points)
        g.closePath()
        g.setFillColor(color)
        g.fillPath()
    }
    func glint(_ x: CGFloat, _ y: CGFloat, _ s: CGFloat, _ color: CGColor) {
        fill([point(x,y-s),point(x+s*0.16,y-s*0.15),point(x+s*0.72,y),
              point(x+s*0.16,y+s*0.15),point(x,y+s),point(x-s*0.16,y+s*0.15),
              point(x-s*0.72,y),point(x-s*0.16,y-s*0.15)],color)
    }
    func stars(_ n: Int, _ colors: [Int], _ area: CGRect = bounds) {
        var seed: UInt64 = 144
        func random() -> CGFloat {
            seed = 1664525 &* seed &+ 1013904223
            return CGFloat(seed & 0xffff) / 65536
        }
        for i in 0..<n {
            let x = area.minX + area.width*random(), y = area.minY + area.height*random()
            let c = ink(colors[i % colors.count],0.25+random()*0.7)
            if i % 9 == 0 { glint(x,y,4+random()*11,c) }
            else {
                g.setFillColor(c)
                g.fillEllipse(in: circle(x,y,0.6+random()*2.1))
            }
        }
    }
    // Fit to visible ink bounds so overshoots and punctuation align optically.
    func type(_ text: String, _ x: CGFloat, _ y: CGFloat, _ h: CGFloat,
              _ shades: [Int], weight: Int = 900, tracking: CGFloat = 0,
              slant: CGFloat = 0, maxWidth: CGFloat = 1100, center: Bool = false) {
        let f = CTFontCreateWithGraphicsFont(faces[weight]!, 256, nil, nil)
        let attrs: [NSAttributedString.Key: Any] = [
            .font: f, .kern: tracking * CTFontGetCapHeight(f) / h
        ]
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: attrs))
        let path = CGMutablePath()
        for run in CTLineGetGlyphRuns(line) as! [CTRun] {
            for i in 0..<CTRunGetGlyphCount(run) {
                var glyph = CGGlyph(), pos = CGPoint.zero
                CTRunGetGlyphs(run, CFRange(location: i, length: 1), &glyph)
                CTRunGetPositions(run, CFRange(location: i, length: 1), &pos)
                if let glyphPath = CTFontCreatePathForGlyph(f, glyph, nil) {
                    path.addPath(glyphPath, transform: CGAffineTransform(translationX: pos.x, y: pos.y))
                }
            }
        }
        let b = path.boundingBoxOfPath, sy = h / b.height
        let sx = min(sy, (maxWidth - slant*h) / b.width)
        let left = center ? x - (b.width*sx + h*slant)/2 : x
        var t = CGAffineTransform(a: sx, b: 0, c: slant*sy, d: -sy,
                                  tx: left - sx*b.minX - slant*sy*b.minY, ty: y+sy*b.maxY)
        g.saveGState()
        g.addPath(path.copy(using: &t)!)
        if shades.count == 1 {
            g.setFillColor(ink(shades[0]))
            g.fillPath()
        } else {
            g.clip()
            wash(point(x,y),point(x,y+h),shades.map{ink($0)})
        }
        g.restoreGState()
    }
    func caption(_ text: String, _ x: CGFloat, _ y: CGFloat, _ color: Int) {
        glint(x+9,y+9,16,ink(color))
        type(text,x+34,y,18,[color],weight:800,tracking:3)
    }
    func save(_ name: String) throws {
        let out = canvas(1)
        out.interpolationQuality = .high
        out.draw(g.makeImage()!, in: bounds)
        let bitmap = NSBitmapImageRep(cgImage: out.makeImage()!)
        for quality in [0.93,0.9,0.87,0.84,0.80,0.76,0.72] {
            let bytes = bitmap.representation(using: .jpeg, properties: [.compressionFactor:quality])!
            if bytes.count > 180000 && quality > 0.72 { continue }
            try bytes.write(to: destination.appendingPathComponent(name + ".jpg"), options: .atomic)
            print(name,bytes.count)
            break
        }
    }
}

func game() throws {
    let p = Poster()
    p.draw(scene,76,-51,1260)
    p.wash(point(78,0),point(712,0),[ink(0x030a1d),ink(0x03102a,0.92),ink(0x04122b,0.68),ink(0x04142d,0)])
    p.light(278,238,430,0x14418c,0.26)
    p.stars(60,[ice,white],CGRect(x: 0,y: 0,width: 540,height: 630))
    p.caption("SURVIVAL ON INJECTIVE",62,133,ice)
    p.draw(logo,51,177,581)
    p.type("If it’s dead,",60,339,57,[white],weight:800)
    p.type("why are you running?",60,411,68,[0xd3fbff,0x77e4fc],weight:800,maxWidth:495)
    try p.save("game")
}

func win() throws {
    let p = Poster()
    p.wash(point(0,630),point(1050,0),[ink(0x12423d),ink(0x05262b),ink(0x041220)])
    p.light(277,330,515,0x13ffae,0.51)
    // A pointed arch echoes a germinating seed.
    let arch = CGMutablePath()
    arch.move(to: point(318,37))
    arch.addCurve(to: point(581,379), control1: point(449,96), control2: point(581,205))
    arch.addCurve(to: point(318,586), control1: point(581,520), control2: point(480,586))
    arch.addCurve(to: point(55,379), control1: point(155,586), control2: point(55,520))
    arch.addCurve(to: point(318,37), control1: point(55,205), control2: point(186,96))
    p.g.saveGState()
    p.g.addPath(arch); p.g.clip()
    p.wash(point(0,38),point(0,585),[ink(0x03273c),ink(0x007a61),ink(0xcbff81)])
    for i in -6...6 {
        let x = CGFloat(i)*92+318
        p.fill([point(318,495),point(x-12,0),point(x+11,0)],ink(0x9aff83,0.12))
    }
    p.light(318,441,294,0xceff80,0.89)
    for i in 1...3 {
        let w = CGFloat(i)*136, h = w*0.18
        p.g.setStrokeColor(ink(0xfaffb2,0.95)); p.g.setLineWidth(3)
        p.g.strokeEllipse(in: CGRect(x:318-w/2,y:489-h/2,width:w,height:h))
    }
    p.g.restoreGState()
    p.g.setStrokeColor(ink(0xbbffc2)); p.g.setLineWidth(3)
    p.g.addPath(arch); p.g.strokePath()
    p.stars(142,[mint,0xfff3bd],CGRect(x:0,y:0,width:610,height:630))
    p.draw(pip,132,121,372)
    p.glint(318,39,29,ink(white))
    p.glint(525,512,35,ink(white))
    p.draw(logo,655,80,348)
    p.caption("VICTORY",661,209,0xffdb8c)
    p.type("PIP PLANTED",655,264,82,[white],maxWidth:490)
    p.type("THE SEED",654,364,106,[0xf3ffb5,0x70ffc2],maxWidth:490)
    p.type("12 proofs of life. One last leap.",659,513,31,[0xd3ffed],weight:600,maxWidth:475)
    try p.save("win")
}
func first() throws {
    let p = Poster()
    p.wash(point(0,0),point(560,549),[ink(0x372214),ink(0x151326),ink(0x080f20)])
    p.light(300,314,360,0xcd7225,0.26)
    p.fill([point(736,0),point(1200,0),point(1200,630),point(511,630)],ink(gold))
    p.g.saveGState()
    p.g.addLines(between:[point(747,0),point(1200,0),point(1200,630),point(522,630)])
    p.g.clip()
    p.draw(scene,-191,-149,1620)
    p.wash(point(0,345),point(0,630),[ink(0x48200f,0),ink(0x642917,0.49)])
    p.g.restoreGState()
    p.line(point(712,0),point(487,630),ink(gold,0.37),2)
    p.stars(106,[gold,white],CGRect(x:0,y:0,width:611,height:630))
    p.draw(logo,136,53,346)
    // Individual gilt leaves along two mirrored arcs.
    for side: CGFloat in [-1,1] {
        p.g.saveGState()
        p.g.translateBy(x:310,y:310)
        p.g.scaleBy(x:side,y:1)
        let stem = CGMutablePath()
        for i in 0...10 {
            let angle = CGFloat(i)*0.136 - 0.49
            let c = point(206*cos(angle),194*sin(angle))
            if i == 0 {stem.move(to:c)} else {stem.addLine(to:c)}
            p.g.saveGState()
            p.g.translateBy(x:c.x,y:c.y)
            p.g.rotate(by:angle)
            for outer: CGFloat in [-1,1] {
                p.g.move(to:.zero)
                p.g.addQuadCurve(to: point(outer*26,-33),control:point(outer*7,-28))
                p.g.addQuadCurve(to:.zero,control:point(outer*23,-9))
                p.g.setFillColor(ink(outer == 1 ? 0xffda76 : 0xffb94b))
                p.g.fillPath()
            }
            p.g.restoreGState()
        }
        p.g.setStrokeColor(ink(gold)); p.g.setLineWidth(2); p.g.addPath(stem); p.g.strokePath()
        p.g.restoreGState()
    }
    p.type("#1",305,176,254,[0xfff8c8,0xffcd52,0xffac20,0xffdf84],slant:0.065,maxWidth:267,center:true)
    p.glint(411,182,26,ink(white))
    p.type("FIRST PLACE",300,487,59,[0xfff5d6],weight:800,tracking:2,center:true)
    try p.save("first")
}

func podium() throws {
    let p = Poster()
    p.wash(point(0,0),point(1030,610),[ink(0x0a0f2b),ink(0x1a1548),ink(0x4b2994)])
    p.light(860,264,440,0x8b5bff,0.8)
    for i in 0..<12 {
        let a = CGFloat(i)*CGFloat.pi/6
        p.fill([point(855,304),point(855+1024*cos(a),304+1024*sin(a)),
                point(855+1024*cos(a+0.19),304+1024*sin(a+0.19))],ink(0xbeb5ff,0.061))
    }
    p.stars(132,[white,0xffbb98,0x81daff])
    // Bevelled podium in perspective. No numbered step assigns Pip an
    // invented rank when the result is second or third.
    func block(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ color: Int) {
        p.fill([point(x,y),point(x+32,y-18),point(x+w-32,y-18),point(x+w,y)],ink(0xe3d6ff))
        p.g.saveGState()
        p.g.clip(to:CGRect(x:x,y:y,width:w,height:640-y))
        p.wash(point(x,y),point(x,621),[ink(color),ink(0x28236d),ink(0x171948)])
        p.g.restoreGState()
        p.line(point(x,y),point(x+w,y),ink(white),5)
        p.line(point(x+2,y),point(x+2,630),ink(0xffeeff,0.6),3)
        p.line(point(x+w-2,y),point(x+w-2,630),ink(0x170536,0.6),4)
    }
    block(565,468,221,0x886ffe)
    block(956,517,216,0x7561eb)
    block(736,407,253,0xb08afb)
    p.glint(860,498,50,ink(0xf4ddff))
    p.glint(807,498,20,ink(0xf4ddff))
    p.glint(913,498,20,ink(0xf4ddff))
    p.draw(pip,673,21,377)
    p.glint(1013,167,31,ink(white))
    p.glint(684,317,21,ink(white))
    p.draw(logo,66,102,353)
    p.type("TOP 3",57,229,189,[white,0xf6edff,0xbc99ff],slant:0.08,maxWidth:499)
    p.type("ON THE PODIUM",68,464,47,[0xe1d7ff],weight:800,tracking:2)
    try p.save("podium")
}

func order() throws {
    let p = Poster()
    p.draw(scene,15,-54,1320)
    p.wash(point(70,0),point(785,0),[ink(0x120e1b),ink(0x1a1221,0.98),ink(0x241020,0.86),ink(0x421129,0)])
    p.wash(point(0,370),point(0,630),[ink(0x311022,0),ink(0x2b0819,0.89)])
    p.light(180,480,603,0xd02232,0.23)
    let coral = 0xff5961
    // Decorative candlesticks fade behind the headline. No price labels
    // or plotted user data are baked into the shared artwork.
    for i in 0..<36 {
        let x = CGFloat(21+i*34)
        let y = 568 - CGFloat(i)*0.3 + sin(CGFloat(i)*0.7)*29
        let a: CGFloat = i < 17 ? 0.18 : 0.9
        let col = i%4 == 1 ? 0x63e8db : coral
        p.line(point(x,y-35),point(x,y+36),ink(col,a),2)
        p.line(point(x,y-19),point(x,y+19),ink(col,a),15)
    }
    p.draw(logo,61,67,334)
    p.type("A REAL",59,202,71,[white],tracking:1)
    p.type("INJECTIVE ORDER",57,303,83,[0xffbd98,0xff535c],maxWidth:592)
    p.type("KILLED ME.",57,415,112,[white],maxWidth:527)
    try p.save("order")
}

func run() throws {
    let p = Poster()
    p.wash(point(0,0),point(1090,610),[ink(0x07385e),ink(0x061831),ink(0x050d21)])
    p.light(313,310,457,0x007daf,0.52)
    for i in 0..<25 {
        let y = CGFloat((i*137)%730)
        p.line(point(0,y),point(CGFloat(190+i*19),y-79),ink(ice,0.12),CGFloat(1+i%5))
    }
    let cx: CGFloat = 314, cy: CGFloat = 334
    p.g.saveGState()
    p.g.addEllipse(in: circle(cx,cy,232)); p.g.clip()
    p.draw(scene,-485,-25,1176)
    p.g.restoreGState()
    p.line(point(cx,76),point(cx,42),ink(ice),25)
    p.line(point(cx-38,38),point(cx+38,38),ink(mint),21)
    for (r,w) in [(266,7),(230,3)] {
        p.g.setStrokeColor(ink(ice)); p.g.setLineWidth(CGFloat(w))
        p.g.strokeEllipse(in:circle(cx,cy,CGFloat(r)))
    }
    for i in 0..<60 {
        let a = CGFloat(i)*CGFloat.pi/30
        let r: CGFloat = i%5 == 0 ? 237 : 247
        p.line(point(cx+cos(a)*r,cy+sin(a)*r),point(cx+cos(a)*257,cy+sin(a)*257),
               ink(i%5 == 0 ? white : ice,0.95),i%5 == 0 ? 5 : 2)
    }
    p.glint(517,162,29,ink(white))
    p.draw(logo,665,70,341)
    p.type("HOW LONG",645,204,90,[white],slant:0.13,maxWidth:482)
    p.type("CAN YOU",633,319,90,[white],slant:0.13,maxWidth:446)
    p.type("SURVIVE?",615,434,112,[0xb7ffe3,0x29e7ee],slant:0.13,maxWidth:524)
    try p.save("run")
}

try game()
try win()
try first()
try podium()
try order()
try run()
