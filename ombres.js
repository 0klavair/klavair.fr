// Les ombres sont toujours là : leur force et leur (petit) mouvement avec la souris sont dans relief.css et recit.html.
'use strict';
localStorage.removeItem('badge_ombres');   // l'ancien réglage « ombres : non »

// ?zones : le détecteur de collisions (zones.js), sur n'importe quelle page
if (new URLSearchParams(location.search).has('zones')) document.head.append(Object.assign(document.createElement('script'), { src:'zones.js' }));
