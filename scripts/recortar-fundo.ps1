param([string]$Entrada, [string]$Saida)

# O recorte é feito em C#, compilado na hora pelo PowerShell (Add-Type): laços sobre milhões de pixels são lentos
# em PowerShell puro e rápidos em C#.
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class Recorte {
    public static string Executar(string entrada, string saida) {
        var src = new Bitmap(entrada);
        int w = src.Width, h = src.Height;
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, w, h);
        var dados = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        var px = new byte[dados.Stride * h];
        Marshal.Copy(dados.Scan0, px, 0, px.Length);

        // A cor do fundo: a média de um bloco 20x20 no canto (a ordem dos bytes é B, G, R, A).
        double fb = 0, fg = 0, fr = 0; int n = 0;
        for (int y = 5; y < 25; y++) for (int x = 5; x < 25; x++) {
            int i = y * dados.Stride + x * 4; fb += px[i]; fg += px[i + 1]; fr += px[i + 2]; n++;
        }
        fb /= n; fg /= n; fr /= n;

        // Para cada pixel: distância até a cor do fundo. Perto (< 28) = fundo, transparente. Longe (> 70) = carro.
        // No meio = borda suave: alfa proporcional, e a cor é "desmisturada" do azul do fundo, para não sobrar
        // um contorno azulado (cor_original = alfa * cor_carro + (1 - alfa) * cor_fundo, resolvido para cor_carro).
        const double PERTO = 28, LONGE = 70;
        int x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int i = y * dados.Stride + x * 4;
            double b = px[i], gg = px[i + 1], r = px[i + 2];
            double d = Math.Sqrt((b - fb) * (b - fb) + (gg - fg) * (gg - fg) + (r - fr) * (r - fr));
            double a = Math.Max(0, Math.Min(1, (d - PERTO) / (LONGE - PERTO)));
            if (a <= 0) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
            if (a < 1) {
                px[i]     = (byte)Math.Max(0, Math.Min(255, (b - (1 - a) * fb) / a));
                px[i + 1] = (byte)Math.Max(0, Math.Min(255, (gg - (1 - a) * fg) / a));
                px[i + 2] = (byte)Math.Max(0, Math.Min(255, (r - (1 - a) * fr) / a));
            }
            px[i + 3] = (byte)(a * 255);
            if (a > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        // Contração da borda (choke) de 1 px: a compressão do JPG espalha o azul do fundo na borda do desenho e deixa uma
        // franja clara. Todo pixel semitransparente encostado num pixel totalmente transparente vai embora. Isso não
        // toca no interior do carro (lá ninguém encosta em transparente).
        var remover = new System.Collections.Generic.List<int>();
        for (int y = 1; y < h - 1; y++) for (int x = 1; x < w - 1; x++) {
            int i = y * dados.Stride + x * 4;
            if (px[i + 3] == 0 || px[i + 3] == 255) continue;
            if (px[i + 3 - 4] == 0 || px[i + 3 + 4] == 0 || px[i + 3 - dados.Stride] == 0 || px[i + 3 + dados.Stride] == 0) remover.Add(i);
        }
        foreach (int i in remover) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; }

        Marshal.Copy(px, 0, dados.Scan0, px.Length);
        bmp.UnlockBits(dados);

        // Corta justo no carro (com 2 px de folga) e espelha: na pista, o carro precisa apontar para a direita.
        var caixa = new Rectangle(x0 - 2, y0 - 2, x1 - x0 + 5, y1 - y0 + 5);
        var corte = bmp.Clone(caixa, PixelFormat.Format32bppArgb);
        corte.RotateFlip(RotateFlipType.RotateNoneFlipX);
        corte.Save(saida, ImageFormat.Png);
        return string.Format("fundo RGB({0:0},{1:0},{2:0}) | recorte {3}x{4} a partir de ({5},{6})", fr, fg, fb, caixa.Width, caixa.Height, caixa.X, caixa.Y);
    }
}
'@

[Recorte]::Executar($Entrada, $Saida)
