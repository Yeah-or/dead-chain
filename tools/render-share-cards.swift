// From the repo root on macOS, run swift tools/render-share-cards.swift /path/to/art
// The six PNG masters are independent of the game's loading screen. See share-art.md.
import AppKit
import ImageIO

guard CommandLine.arguments.count == 2 else {
    fatalError("Specify the directory of the six full-bleed PNG scenes.")
}
let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let source = URL(fileURLWithPath: CommandLine.arguments[1], relativeTo: root)
let destination = root.appendingPathComponent("public/cards")
let width = 1200, height = 630
let bounds = CGRect(x: 0, y: 0, width: width, height: height)
let positions: [(name: String, x: CGFloat, y: CGFloat)] = [
    // Top-left artboard coordinates. The graveyard sky and the grove's
    // moss have room for the wordmark on the right side of those shots.
    ("game", 922, 43), ("run", 40, 43), ("win", 922, 533),
    ("order", 40, 43), ("podium", 40, 43), ("first", 40, 43)
]
let scenes = positions.map { item -> CGImage in
    let url = source.appendingPathComponent(item.name + ".png")
    guard let file = CGImageSourceCreateWithURL(url as CFURL, nil),
          let shot = CGImageSourceCreateImageAtIndex(file, 0, nil),
          shot.width >= width, shot.height >= height,
          abs(CGFloat(shot.width)/CGFloat(shot.height) - bounds.width/bounds.height) < 0.025
    else { fatalError("Expected a landscape scene close to 1.91:1 at \(url.path)") }
    return shot
}

let svg = try String(contentsOf: root.appendingPathComponent("src/dead-chain.svg"), encoding: .utf8)
    .replacingOccurrences(of: #"width="960" height="208""#, with: #"width="1920" height="416""#)
let mark = NSImage(data: Data(svg.utf8))!
let logo = NSBitmapImageRep(data: mark.tiffRepresentation!)!.cgImage!
let logoWidth: CGFloat = 238
let logoHeight = logoWidth * CGFloat(logo.height) / CGFloat(logo.width)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
for (item, shot) in zip(positions, scenes) {
    let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
        bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    context.interpolationQuality = .high
    let scale = max(bounds.width / CGFloat(shot.width), bounds.height / CGFloat(shot.height))
    let w = CGFloat(shot.width) * scale, h = CGFloat(shot.height) * scale
    context.draw(shot, in: CGRect(x: (bounds.width-w)/2, y: (bounds.height-h)/2, width: w, height: h))
    context.setShadow(offset: CGSize(width: 0, height: -2), blur: 7, color: CGColor(gray: 0, alpha: 0.75))
    context.draw(logo, in: CGRect(x: item.x, y: bounds.height-item.y-logoHeight, width: logoWidth, height: logoHeight))
    let bitmap = NSBitmapImageRep(cgImage: context.makeImage()!)
    let bytes = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.94])!
    try bytes.write(to: destination.appendingPathComponent(item.name + ".jpg"), options: .atomic)
    print(item.name, bytes.count)
}
