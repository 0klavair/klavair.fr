// Ticks at a steady pace, even when the tab is hidden.
let timer;
onmessage = event => { clearInterval(timer); timer = setInterval(() => postMessage(0), event.data); };
