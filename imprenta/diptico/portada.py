# Díptico GARA — exterior para imprenta (portada + contraportada).
# Hoja: carta horizontal 279.4 x 215.9 mm + 3 mm de sangrado. Doblez al centro.
# Derecha = portada (logotipo GARA en foil + flor grande en relieve ciego con venas). Izquierda = contraportada.
import os, sys, re
AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'carta-v3', 'generador'))
sys.path.insert(0, os.path.join(AQUI, '..', 'carta-v4-relieve'))
import lib
from fontTools.ttLib import TTFont
import venas, piel as pl

B = 3.0
TW, TH = 279.4, 215.9
W, H = TW + 2 * B, TH + 2 * B
lib.W, lib.H = W, H
lib.FONTS['ms4'] = TTFont(os.path.join(AQUI, '..', 'carta-v4-relieve', 'assets', 'fonts', 'MS-400.ttf'))
lib.FONTS['ms5'] = TTFont(os.path.join(AQUI, '..', 'carta-v4-relieve', 'assets', 'fonts', 'MS-500.ttf'))
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, 'portada')
os.makedirs(SALIDA, exist_ok=True)

DOBLEZ = B + TW / 2
PX0, PX1 = DOBLEZ, B + TW              # portada (corte)
PCX = (PX0 + PX1) / 2
# --- portada: lockup oficial (flor + GARA + HANDBAGS & LEATHER GOODS) en foil
LW = 62.0
x0, y0, x1, y1 = lib.bbox(lib.lock['d']); s = LW / (x1 - x0)
LCY = B + TH * 0.42
lockup = f'<path fill-rule="evenodd" transform="translate({PCX - (x0 + x1) / 2 * s:.3f} {LCY - (y0 + y1) / 2 * s:.3f}) scale({s:.6f})" d="{lib.lock["d"]}"/>'
# --- portada: flor grande en relieve ciego, recortada por la esquina inferior izquierda de la portada
RD = 128.0
RCX, RCY = PX0 + 6.0, B + TH - 6.0
VENAS = venas.todas_las_venas(paso_mm=1.25, ancho_mm=RD, semilla=11)
CLIP = f'<clipPath id="c-portada"><rect x="{DOBLEZ + 2.5:.2f}" y="0" width="{W - DOBLEZ - 2.5:.2f}" height="{H}"/></clipPath>'
def recorte(elems): return [f'<g clip-path="url(#c-portada)">' + ''.join(elems) + '</g>']
# --- contraportada: flor pequeña + sitio, discretos
CCX = B + TW / 4
contra = [lib.flor_en(CCX, B + TH - 30.0, 9.0), lib.text('ms5', 'GARALEATHERGOODS.MX', 2.6, CCX, B + TH - 18.0, 'middle', .2),
          lib.text('ms4', 'Hecho a mano en México', 2.6, CCX, B + TH - 13.5, 'middle', .06)]

capas = {
    'foil': [lockup] + contra,
    'relieve': recorte([lib.flor_en(RCX, RCY, RD)]),
    'venas': recorte([venas.trazo_venas(VENAS, RCX, RCY, RD, 0.25)]),
}
NOMBRES = {'foil': '1-foil-oro', 'relieve': '2-relieve-ciego-flor', 'venas': '3-bajo-relieve-venas'}
GUIAS = (f'<g fill="none" stroke="#00a2e8" stroke-width="0.2"><rect x="{B}" y="{B}" width="{TW}" height="{TH}"/>'
         f'<line x1="{DOBLEZ}" y1="0" x2="{DOBLEZ}" y2="{H}" stroke-dasharray="2 1.5"/></g>')

def doc(elems, defs='', guias=False):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}"><defs>{CLIP}{defs}</defs>'
            f'<rect width="{W}" height="{H}" fill="#fff"/><g fill="#000" stroke="#000" stroke-width="0">' + ''.join(elems) + '</g>'
            + (GUIAS if guias else '') + '</svg>')

for k, v in capas.items():
    open(os.path.join(SALIDA, NOMBRES[k] + '.svg'), 'w').write(doc(v))
open(os.path.join(SALIDA, '0-guias-corte-doblez.svg'), 'w').write(doc([], guias=True))

# --- vista simulada sobre papel marfil
PXMM = 6
papel_png = os.path.join(SALIDA, '_papel.png')
if not os.path.exists(papel_png):
    pl.png_escribir(papel_png, pl.papel(int(W * PXMM), int(H * PXMM), PXMM, semilla=2))
import base64
sys.argv = sys.argv[:1]
import importlib.util
spec = importlib.util.spec_from_file_location('rel', os.path.join(AQUI, '..', 'carta-v4-relieve', 'relieve.py'))
FILTROS = re.search(r"FILTROS = '''(.*?)'''", open(spec.origin).read(), re.S).group(1)
defs = (lib.DEFS_PREVIA + FILTROS).replace('width="158" height="108"', f'width="{W}" height="{H}"')
defs = defs.replace('x1="14" y1="8" x2="128" y2="104"', f'x1="{PX0}" y1="20" x2="{PX1}" y2="{H - 20}"')
img = base64.b64encode(open(papel_png, 'rb').read()).decode()
cuerpo = f'<image href="data:image/png;base64,{img}" x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="none"/>'
cuerpo += '<g fill="#000" stroke="#000" stroke-width="0" filter="url(#alto-papel)">' + ''.join(capas['relieve']) + '</g>'
cuerpo += '<g fill="none" stroke="#000" filter="url(#hundido-papel)">' + ''.join(capas['venas']) + '</g>'
defs += (f'<mask id="m-foil" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}"><g fill="#fff" stroke="#fff" stroke-width="0">' + ''.join(capas['foil']) + '</g></mask>')
cuerpo += f'<g filter="url(#foilsombra)"><rect width="{W}" height="{H}" fill="url(#g-oro)" mask="url(#m-foil)"/></g>'
cuerpo += f'<line x1="{DOBLEZ}" y1="0" x2="{DOBLEZ}" y2="{H}" stroke="#000" stroke-opacity=".08" stroke-width=".4"/>'
open(os.path.join(SALIDA, 'vista.svg'), 'w').write(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H}mm" viewBox="0 0 {W} {H}"><defs>{CLIP}{defs}</defs>{cuerpo}</svg>')
print('ok', SALIDA, W, H)
