# personalsoft3d

Concepto de sitio web interactivo 3D para **PersonalSoft**, *We make it happen*, con una sección **Game Changers**, la onda del logo como fluido no newtoniano y el cursor como reflector.

![Hero](previews/preview-hero.png)

## Qué incluye

- Símbolo de PersonalSoft en 3D (Three.js) que recorre el sitio, reacciona al mouse y al scroll, con una onda tipo audio.
- Scroll suave (Lenis) y animaciones con GSAP + ScrollTrigger: textos que se revelan, palabras que se iluminan, contadores, scroll horizontal de servicios, cinta infinita.
- Cursor personalizado, botones magnéticos y tarjetas con inclinación 3D.
- Pantalla de carga, menú móvil y diseño responsive.

Video del recorrido: [`previews/preview.mp4`](previews/preview.mp4)

## Cómo verlo

Necesita un servidor local (los módulos ES no cargan abriendo el archivo directamente):

```bash
python3 -m http.server 8000
```

Luego abre <http://localhost:8000>.

## Estructura

| Archivo | Contenido |
| --- | --- |
| `index.html` | Estructura y textos |
| `styles.css` | Estilos; la paleta de marca está en las variables `:root` |
| `main.js` | Escena 3D, scroll y animaciones |
| `vendor/` | Three.js r170, GSAP 3, ScrollTrigger y Lenis (copias locales, sin dependencias externas) |

## Pendiente

Las cifras +500 / +1.000 / +10, la lista de servicios, los pasos del proceso, el correo, la ciudad y los enlaces a redes son provisionales.
