using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Text.RegularExpressions;
using System.Xml;

// Rasterize the project's flat M/L SVG paths, without adding a paper backing.
// Parsing in compiled code keeps full-resolution collections inexpensive.
public static class BorderSvgRaster {
    static readonly CultureInfo Culture = CultureInfo.InvariantCulture;
    static readonly Regex Points = new Regex(@"[ML](-?[\d.]+),(-?[\d.]+)", RegexOptions.Compiled);
    static float Number(string text) { return float.Parse(text, Culture); }
    static Color ColorOf(string value) { return ColorTranslator.FromHtml(value); }

    public static void Render(string input, string output, int width, int height, int border) {
        var svg = new XmlDocument();
        svg.XmlResolver = null;
        svg.Load(input);
        if (svg.SelectNodes("//*[local-name()='text']").Count != 0) throw new Exception("A border overlay must not contain text.");
        string[] view = svg.DocumentElement.GetAttribute("viewBox").Split(' ');
        float sx = width / Number(view[2]), sy = height / Number(view[3]);
        if (Math.Abs(sx - sy) > .00001) throw new Exception("Non-uniform export scale");
        using (var bitmap = new Bitmap(width, height, PixelFormat.Format32bppArgb)) {
            using (var graphics = Graphics.FromImage(bitmap)) {
                // The user requested an opaque colored border with a clear
                // center. Back the edge antialiasing with its true ground.
                var ground=(XmlElement)svg.SelectSingleNode("//*[local-name()='path']");
                graphics.Clear(ColorOf(ground.GetAttribute("fill")));
                graphics.PageUnit = GraphicsUnit.Pixel;
                graphics.SmoothingMode = SmoothingMode.AntiAlias;
                graphics.ScaleTransform(sx, sy);
                foreach (XmlElement element in svg.SelectNodes("//*[local-name()='path']")) {
                    string data = element.GetAttribute("d");
                    var matches = Points.Matches(data);
                    if (matches.Count < 2) continue;
                    var points = new PointF[matches.Count];
                    for (int i=0; i<matches.Count; i++) points[i] = new PointF(Number(matches[i].Groups[1].Value),Number(matches[i].Groups[2].Value));
                    using (var path = new GraphicsPath()) {
                        path.AddLines(points);
                        if (data.TrimEnd().EndsWith("Z")) path.CloseFigure();
                        string fill=element.GetAttribute("fill"), stroke=element.GetAttribute("stroke");
                        if (fill.Length>0 && fill!="none") using(var brush=new SolidBrush(ColorOf(fill))) graphics.FillPath(brush,path);
                        if (stroke.Length>0 && stroke!="none") using(var pen=new Pen(ColorOf(stroke),Number(element.GetAttribute("stroke-width")))) {
                            pen.LineJoin=LineJoin.Round;pen.StartCap=LineCap.Round;pen.EndCap=LineCap.Round;
                            graphics.DrawPath(pen,path);
                        }
                    }
                }
                // Keep the entire 140px inset empty, including any fractional
                // antialias coverage from the rule immediately outside it.
                graphics.ResetTransform();
                graphics.SmoothingMode=SmoothingMode.None;
                graphics.CompositingMode=CompositingMode.SourceCopy;
                using(var clear=new SolidBrush(Color.FromArgb(0,0,0,0))) graphics.FillRectangle(clear,border,border,width-2*border,height-2*border);
            }
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(output)));
            bitmap.Save(output,ImageFormat.Png);
        }
    }

    public static void ContactSheet(string[] files, string[] labels, string output) {
        int columns=4, tileWidth=250, tileHeight=350, gap=22, top=60;
        int rows=(files.Length+columns-1)/columns;
        using(var sheet=new Bitmap(gap+columns*(tileWidth+gap),top+rows*(tileHeight+42)))
        using(var g=Graphics.FromImage(sheet))
        using(var ink=new SolidBrush(Color.FromArgb(42,53,45)))
        using(var checker=new SolidBrush(Color.FromArgb(220,224,222)))
        using(var title=new Font("Segoe UI",21,FontStyle.Bold))
        using(var label=new Font("Segoe UI",10)) {
            g.Clear(Color.FromArgb(245,245,240));
            g.DrawString("OnePlus Pad - 24 transparent border PNGs",title,ink,20,12);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            for(int i=0;i<files.Length;i++) {
                int x=gap+(i%columns)*(tileWidth+gap),y=top+(i/columns)*(tileHeight+42);
                g.FillRectangle(Brushes.White,x,y,tileWidth,tileHeight);
                for(int cy=0;cy<tileHeight;cy+=10)for(int cx=0;cx<tileWidth;cx+=10)
                    if(((cx/10+cy/10)%2)==0)g.FillRectangle(checker,x+cx,y+cy,Math.Min(10,tileWidth-cx),Math.Min(10,tileHeight-cy));
                using(var image=Image.FromFile(files[i]))g.DrawImage(image,new Rectangle(x,y,tileWidth,tileHeight));
                g.DrawString(labels[i],label,ink,x,y+tileHeight+6);
            }
            sheet.Save(output,ImageFormat.Png);
        }
    }
}
