// Vector artwork in AppKit coordinates, rasterized once per icon density.
ObjC.import('AppKit');
function color(r,g,b,a) { return $.NSColor.colorWithSRGBRedGreenBlueAlpha(r/255,g/255,b/255,a); }
function rounded(x,y,w,h,r) {
    return $.NSBezierPath.bezierPathWithRoundedRectXRadiusYRadius($.NSMakeRect(x,y,w,h),r,r);
}
function circle(x,y,r) {
    return $.NSBezierPath.bezierPathWithOvalInRect($.NSMakeRect(x-r,y-r,2*r,2*r));
}
function stroke(shape,c,w) {
    c.setStroke;
    shape.lineWidth=w;
    shape.lineCapStyle=$.NSLineCapStyleRound;
    shape.lineJoinStyle=$.NSLineJoinStyleRound;
    shape.stroke;
}
function line(x,y,x2,y2,x3,y3) {
    var p=$.NSBezierPath.bezierPath;
    p.moveToPoint($.NSMakePoint(x,y));
    p.lineToPoint($.NSMakePoint(x2,y2));
    p.lineToPoint($.NSMakePoint(x3,y3));
    return p;
}
function paint(p,c) { c.setFill; p.fill; }
function gradient(p,top,bottom) {
    $.NSGradient.alloc.initWithStartingColorEndingColor(top,bottom).drawInBezierPathAngle(p,-90);
}
function draw(n,file) {
    var rep=$.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null,n,n,8,4,true,false,$.NSDeviceRGBColorSpace,0,0);
    $.NSGraphicsContext.saveGraphicsState;
    $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
    var transform=$.NSAffineTransform.transform;
    transform.scaleBy(n/1024);
    transform.concat;
    var white=color(255,255,255,1), tile=rounded(99,99,826,826,194);
    for (var i=24; i>0; i-=3) {
        paint(rounded(99-i,85-i,826+2*i,826+2*i,194+i),color(0,18,45,0.022));
    }
    gradient(tile,color(49,156,255,1),color(20,74,198,1));
    stroke(rounded(103,103,818,818,190),color(255,255,255,0.25),7);
    stroke(circle(475,541,256),color(8,48,147,0.27),63);
    stroke(circle(475,551,256),white,57);
    stroke(line(475,707,475,551,568,494),white,57);
    paint(circle(684,343,160),color(22,91,206,1));
    gradient(circle(684,343,138),color(132,247,199,1),color(66,215,161,1));
    stroke(line(613,344,665,295,754,390),color(11,76,103,1),39);
    $.NSGraphicsContext.restoreGraphicsState;
    if (!rep.representationUsingTypeProperties($.NSBitmapImageFileTypePNG,$({})).writeToFileAtomically(file,true)) throw Error(file);
}
function run(args) {
    [16,32,128,256,512].forEach(function(n) {
        var base=args[0]+'/icon_'+n+'x'+n;
        draw(n,base+'.png');
        draw(n*2,base+'@2x.png');
    });
}
