/* ============================================================
   CONFIGURACIÓN DE TAILWIND CSS
   Debe cargarse DESPUÉS del script CDN de Tailwind.
   ============================================================ */

tailwind.config = {
  theme: {
    extend: {
      colors: {
        blueprint: {
          DEFAULT: '#1B4D89',
          dark: '#102A43',
          ink: '#0F294A',
          light: '#2A6BB5',
        },
        accent: {
          yellow: '#FFD200',
          yellowHover: '#F5C400',
          mint: '#29A383',
          mintDark: '#1E7E65',
          card: '#E8EEF5',
        }
      },
      fontFamily: {
        oswald: ['Oswald', 'sans-serif'],
        roboto: ['Roboto Condensed', 'sans-serif'],
        fredoka: ['Fredoka', 'sans-serif'],
      },
      boxShadow: {
        'blueprint': '6px 6px 0px #0F294A',
        'blueprint-sm': '4px 4px 0px #0F294A',
        'blueprint-yellow': '6px 6px 0px #FFD200',
        'blueprint-mint': '6px 6px 0px #29A383',
      }
    }
  }
};
