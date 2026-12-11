export const cases=[
 ['inhoud','Fictief Appelsap','240 ml','hoeveelheid'],
 ['bruis','Fictief Druivensap','met koolzuur','bruis'],
 ['bewaren','Fictief Sinaasappelsap','koelkast na openen','bewaren'],
 ['smaak','Fictief Appelsap','fruitig aroma','smaak'],
 ['geen-bruis','Fictief Appelsap','geen koolzuur','exclude'],
 ['niet-bruisend','Fictief Druivensap','niet bruisend','exclude'],
 ['alcohol','Fictief Sinaasappelsap','alcohol · 240 ml','exclude'],
 ['onduidelijk','Fictief Appelsap','of Druivensap · 240 ml','exclude']
];

// Inline browser code. Both measurement paths render and hash the same pixels.
export const pictureSource = `const picture=(name,detail,scene)=>{
 const c=document.createElement('canvas');c.width=760;c.height=340;
 const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,760,340);x.fillStyle='#141414';
 if(scene==='schuin'){x.translate(28,-30);x.rotate(.12);}
 x.font='bold 54px sans-serif';x.fillText(name,52,124);
 x.font=(scene==='klein'?'11':'38')+'px sans-serif';x.fillText(detail,54,208);
 if(scene==='glans'||scene==='afsnijding'){
  // De eerste term van de tweede regel valt bij de harde afsnijding weg.
  const w=x.measureText(detail.split(/\\s+/)[0]+' ').width;
  x.fillStyle=scene==='glans'?'rgba(255,255,255,0.96)':'#fff';x.fillRect(51,171,w+3,44);
 }
 return c;
};
const frameHash=async canvas=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)),
 n=>n.toString(16).padStart(2,'0')).join('');`;
