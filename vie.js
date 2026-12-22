// Une partie est définie par son jeu, son terrain, sa figure, sa règle et son dénouement.
export const sites=[
 ['au café',-6,-5],['devant la boutique',5.8,-5],['près du banc',-5,5],
 ['près du lampadaire',5,5],['sur le parvis',0,-5],['dans le jardin',0,5]
];
const jeux=[
 ['Danse','On danse ensemble ?','Je prends le rythme !',1,1,.28],
 ['Course de relais','Qui prend le relais ?','Passe-moi le témoin !',2.4,.48,.06],
 ['Cache-cache','Je compte jusqu’à dix !','Ne regarde pas !',1.8,.12,0],
 ['Concert','On improvise un morceau ?','Je fais la basse.',.32,1.3,.16],
 ['Chasse au trésor','On cherche le coffre ?','Je vois déjà une piste.',1.4,.35,.04],
 ['Photo de groupe','Une photo souvenir ?','Attends, je me recoiffe !',.45,.08,0],
 ['Sauts synchronisés','On saute à trois ?','Un, deux…',.38,1.2,.72],
 ['Patinage','On glisse ensemble ?','Je te suis dans les virages.',2,.32,0],
 ['Parade','En avant la fanfare !','Je passe devant !',1.5,.75,.19],
 ['Jeu du miroir','Imite tous mes gestes.','Même les yeux fermés ?',.72,.8,.09],
 ['Chaises musicales','On change de place en musique ?','Je surveille le dernier banc.',1.65,.63,.1],
 ['Étoiles filantes','On attrape les étoiles ?','Je prends les roses !',1.24,.91,.42]
];
const figures=['en cercle','en huit','en zigzag','en ligne','en spirale','en vague','en carré','en étoile'];
const regles=[['au ralenti',.48],['à toute vitesse',1.52],['à reculons',-1],['avec des pauses',1],['en accélérant',1]];
const fins=[
 ['Record battu !',12,9],['On y est arrivés ensemble !',8,6],
 ['Oups, on a raté la fin… On réessaie ?',2,-6],['On improvise un dernier tour !',5,2]
];
export const total=jeux.length*figures.length*regles.length*fins.length*sites.length;
export function scenario(id){
 const take=a=>{const n=id%a.length;id=Math.floor(id/a.length);return n};
 const site=take(sites),game=take(jeux),path=take(figures),rule=take(regles),result=take(fins);
 const [title,ask,answer,radius,speed,jump]=jeux[game];
 const [ending,points,mood]=fins[result];
 const challenge=figures[path]+', '+regles[rule][0];
 return {site,game,path,rule,result,title,ask,answer,radius,speed,jump,ending,points,mood,challenge,place:sites[site][0]}
}
export function motion(e,t,index,count){
 let tempo=t*regles[e.rule][1];
 if(e.rule===3)tempo=Math.floor(t/3)*2+Math.min(t%3,2);
 if(e.rule===4)tempo=t*(.35+.042*t);
 const phase=index*2*Math.PI/count;
 const u=tempo*e.speed+phase,s=Math.sin(u),c=Math.cos(u);
 const tri=Math.asin(s)*2/Math.PI;
 let a=c,b=s;
 switch(e.path){
 case 1:a=s;b=s*c;break;
 case 2:a=tri;b=Math.sin(3*u)*.58;break;
 case 3:a=tri;b=(index-(count-1)/2)*.38;break;
 case 4:a*=.65+.35*Math.sin(tempo);b*=.65+.35*Math.sin(tempo);break;
 case 5:a=(index-(count-1)/2)*.55;b=s;break;
 case 6:a=Math.min(1,Math.max(-1,c*1.41));b=Math.min(1,Math.max(-1,s*1.41));break;
 case 7:a*=.7+.3*Math.cos(5*u);b*=.7+.3*Math.cos(5*u);break
 }
 const power=e.result===2&&t>13?.25:e.result===3&&t>13?1.32:1;
 return {x:a*e.radius*.55*power,z:b*e.radius*.48*power,y:e.jump*Math.abs(Math.sin(tempo*3+(e.game===6?0:phase))),lean:.11*Math.sin(2*u)}
}
export function moodLabel(n){return n>=85?'En pleine forme':n>=65?'Joyeux':n>=45?'Curieux':n>=25?'Fatigué':'Besoin de repos'}
export function award(state,event,others){
 state.score+=event.points;
 state.mood=Math.max(0,Math.min(100,state.mood+event.mood-(event.jump>.3?5:2)+ (state.mood<35?8:0)));
 for(const name of others)state.friends[name]=(state.friends[name]||0)+1;
 state.games++;
}
export function nearest(views,az,el,failed){
 let best=Infinity,nom;
 for(const v of views){
   if(failed.has(v.vue))continue;
   const da=Math.abs((v.az-az+540)%360-180);
   // Une photo haute isolée ne doit pas faire pivoter le badge de profil vers la face.
   if(da>8)continue;
   const score=da*da+Math.min(25,Math.abs(v.el-el))**2*.18+v.cout;
   if(score<best){best=score;nom=v.vue}
 }
 return nom
}
