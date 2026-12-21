param([string]$Entrada, [string]$Saida, [int]$Perto = 40, [int]$Longe = 80, [int]$AreaFechada = 400, [int]$CortarBaixo = 0, [int]$SombraDesdeY = -1, [switch]$Espelhar)

# Recorte por "balde de tinta" (flood fill): para fundos claros em fotos de produto, onde o objeto TEM partes da mesma
# cor do fundo (cromado, faróis, reflexos). Diferente do recortar-fundo.ps1, que apaga toda cor parecida com o fundo,
# aqui a remoção começa nas bordas da imagem e só se espalha por pixels CONECTADOS ao fundo: o branco de dentro do
# objeto não encosta na borda e fica.
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class RecorteConectado {
    /** O brilho mínimo (0-255) de um pixel de sombra: abaixo disso é pneu, que não pode ser apagado. */
    public static int MinimoSombra = 65;
    public static string Executar(string entrada, string saida, double perto, double longe, int areaFechada, int cortarBaixo, int sombraDesdeY, bool espelhar) {
        var src = new Bitmap(entrada);
        int w = src.Width, h = src.Height;
        var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, w, h);
        var dados = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int st = dados.Stride;
        var px = new byte[st * h];
        Marshal.Copy(dados.Scan0, px, 0, px.Length);

        // A cor do fundo: a média do canto (B, G, R).
        double fb = 0, fg = 0, fr = 0; int n = 0;
        for (int y = 2; y < 12; y++) for (int x = 2; x < 12; x++) { int i = y * st + x * 4; fb += px[i]; fg += px[i + 1]; fr += px[i + 2]; n++; }
        fb /= n; fg /= n; fr /= n;
        Func<int, double> dist = i => Math.Sqrt((px[i] - fb) * (px[i] - fb) + (px[i + 1] - fg) * (px[i + 1] - fg) + (px[i + 2] - fr) * (px[i + 2] - fr));

        // O balde de tinta: uma fila começa com todos os pixels da borda parecidos com o fundo e vai visitando os
        // vizinhos parecidos. Tudo o que for alcançado é fundo.
        var fundo = new bool[w * h];
        var fila = new Queue<int>();
        Action<int, int> tentar = (x, y) => {
            if (x < 0 || y < 0 || x >= w || y >= h) return;
            int k = y * w + x;
            if (fundo[k] || dist(y * st + x * 4) >= perto) return;
            fundo[k] = true; fila.Enqueue(k);
        };
        for (int x = 0; x < w; x++) { tentar(x, 0); tentar(x, h - 1); }
        for (int y = 0; y < h; y++) { tentar(0, y); tentar(w - 1, y); }
        while (fila.Count > 0) {
            int k = fila.Dequeue(); int x = k % w, y = k / w;
            tentar(x + 1, y); tentar(x - 1, y); tentar(x, y + 1); tentar(x, y - 1);
        }

        // A sombra da foto de produto: um degradê CINZA embaixo do objeto, escuro demais para parecer o fundo branco.
        // Um segundo balde parte do fundo e se espalha só por pixels cinzas (sem saturação: max - min pequeno) e não
        // muito escuros. Ele para na lataria colorida (saturada) e no pneu (escuro); o cromado das rodas está cercado
        // pelo pneu e não é alcançado. Só age de sombraDesdeY para baixo, para não comer peças cinzas do alto
        // (aerofólio, faróis) que também encostam no fundo.
        if (sombraDesdeY >= 0) {
            Func<int, bool> sombra = i => {
                int mx = Math.Max(px[i], Math.Max(px[i + 1], px[i + 2])), mn = Math.Min(px[i], Math.Min(px[i + 1], px[i + 2]));
                return mx - mn < 24 && mx > MinimoSombra;
            };
            var f3 = new Queue<int>();
            for (int y = sombraDesdeY; y < h; y++) for (int x = 0; x < w; x++) if (fundo[y * w + x]) f3.Enqueue(y * w + x);
            while (f3.Count > 0) {
                int k = f3.Dequeue(); int x = k % w, y = k / w;
                foreach (var v in new[] { k + 1, k - 1, k + w, k - w }) {
                    if (v < 0 || v >= w * h || fundo[v]) continue;
                    if ((v == k + 1 && x == w - 1) || (v == k - 1 && x == 0)) continue;
                    if (v / w < sombraDesdeY || !sombra((v / w) * st + (v % w) * 4)) continue;
                    fundo[v] = true; f3.Enqueue(v);
                }
            }
        }

        // Áreas fechadas: o fundo visto através de um vidro fica cercado pelo objeto e o balde não chega nele.
        // Procuramos cada mancha de pixels quase brancos que sobrou; as GRANDES (>= areaFechada px) são fundo visto
        // por uma abertura e saem; as pequenas (cromado, reflexos, faróis) ficam.
        var visto = new bool[w * h];
        for (int inicio = 0; inicio < w * h; inicio++) {
            if (fundo[inicio] || visto[inicio] || dist((inicio / w) * st + (inicio % w) * 4) >= perto * 0.6) continue;
            var mancha = new List<int>(); var f2 = new Queue<int>();
            visto[inicio] = true; f2.Enqueue(inicio);
            while (f2.Count > 0) {
                int k = f2.Dequeue(); mancha.Add(k); int x = k % w, y = k / w;
                foreach (var v in new[] { k + 1, k - 1, k + w, k - w }) {
                    if (v < 0 || v >= w * h || visto[v] || fundo[v]) continue;
                    if ((v == k + 1 && x == w - 1) || (v == k - 1 && x == 0)) continue;
                    if (dist((v / w) * st + (v % w) * 4) >= perto * 0.6) continue;
                    visto[v] = true; f2.Enqueue(v);
                }
            }
            if (mancha.Count >= areaFechada) foreach (int k in mancha) fundo[k] = true;
        }

        // Alfa: fundo = 0. Pixel do objeto encostado no fundo = borda suave (alfa pela distância, cor desmisturada do
        // fundo). Interior do objeto = opaco, mesmo que seja branco.
        int x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int k = y * w + x, i = y * st + x * 4;
            if (fundo[k]) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue; }
            bool borda = (x > 0 && fundo[k - 1]) || (x < w - 1 && fundo[k + 1]) || (y > 0 && fundo[k - w]) || (y < h - 1 && fundo[k + w]);
            double a = 1;
            if (borda) {
                a = Math.Max(0, Math.Min(1, (dist(i) - perto) / (longe - perto)));
                if (a > 0 && a < 1) {
                    px[i]     = (byte)Math.Max(0, Math.Min(255, (px[i] - (1 - a) * fb) / a));
                    px[i + 1] = (byte)Math.Max(0, Math.Min(255, (px[i + 1] - (1 - a) * fg) / a));
                    px[i + 2] = (byte)Math.Max(0, Math.Min(255, (px[i + 2] - (1 - a) * fr) / a));
                }
            }
            px[i + 3] = (byte)(a * 255);
            if (a > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        Marshal.Copy(px, 0, dados.Scan0, px.Length);
        bmp.UnlockBits(dados);

        // cortarBaixo tira linhas do pé do recorte: a sombra que a foto de produto tem embaixo do objeto.
        var caixa = new Rectangle(Math.Max(0, x0 - 2), Math.Max(0, y0 - 2), Math.Min(w - x0 + 2, x1 - x0 + 5), Math.Min(h - y0 + 2, y1 - y0 + 5) - cortarBaixo);
        var corte = bmp.Clone(caixa, PixelFormat.Format32bppArgb);
        if (espelhar) corte.RotateFlip(RotateFlipType.RotateNoneFlipX);
        corte.Save(saida, ImageFormat.Png);
        return string.Format("fundo RGB({0:0},{1:0},{2:0}) | recorte {3}x{4} a partir de ({5},{6})", fr, fg, fb, caixa.Width, caixa.Height, caixa.X, caixa.Y);
    }
}
'@

[RecorteConectado]::Executar($Entrada, $Saida, $Perto, $Longe, $AreaFechada, $CortarBaixo, $SombraDesdeY, $Espelhar.IsPresent)
