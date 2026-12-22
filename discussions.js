// Ce que deux badges se racontent quand ils se rencontrent.
// Une conversation = des répliques séparées par « | », dites à tour de rôle. Elles sortent dans un ordre
// mélangé, sans répétition tant que toutes ne sont pas passées (la position est gardée d'une visite à l'autre).
'use strict';
const Discussions = (() => {
  const ECRITES = `
tu dors ?|non.|tu fais quoi alors ?|je fais semblant.|de dormir ?|de pas dormir.
c'est quoi ta couleur préférée ?|la mienne.|c'est pas une réponse.|c'est une très belle réponse.
t'as vu la personne qui nous regarde ?|oui. fais comme si de rien.|trop tard, j'ai cligné.|bravo.
tu penses à quoi ?|à une clé.|laquelle ?|la petite. elle tinte bien.|ah oui. quel talent.
on est lundi ?|je sais pas. je suis un porte-clés.|tu donnes l'heure.|l'heure. pas l'opinion.
j'ai secoué la tête.|pourquoi ?|pour voir.|et alors ?|j'ai vu flou. excellent.
tu fais quoi ce soir ?|je pends.|encore ?|c'est ma passion.
il fait sombre chez toi ?|dans la poche, oui.|tu fais quoi dans le noir ?|je compte les miettes.|combien ?|j'en suis à un biscuit entier.
tu sais sourire ?|regarde.|c'est tes yeux qui sont un peu plissés.|c'est mon maximum.
je crois que je suis tactile.|qui te l'a dit ?|un doigt.|il avait quoi, ce doigt ?|de la sauce.
on fait la course ?|on n'a pas de jambes.|de clignements alors.|trois, deux...|j'ai déjà gagné.
t'as une carte mémoire ?|oui.|tu y mets quoi ?|des photos floues.|précieux.|les plus précieuses.
chut.|quoi ?|j'écoute.|quoi ?|toi, qui demandes quoi.
tu crois qu'on rêve ?|je fais des mises à jour.|c'est pareil ?|je me réveille différent. donc oui.
j'ai vingt pour cent.|de quoi ?|de batterie.|va te brancher.|après cette conversation.|alors salut.
tu préfères les clés ou les sacs ?|les sacs. ça balance plus.|amateur.|peureux.|accroché de naissance.
dis un secret.|j'ai peur des aimants.|sérieux ?|une fois, j'ai collé à un frigo tout un week-end.
quelqu'un m'a appelé « le truc ».|oh non.|« passe-moi le truc ».|courage. tu as un prénom.|lequel ?|on verra ça avec ton humain.
tu brilles aujourd'hui.|merci. une manche de pull.|elle t'a astiqué ?|sans le savoir.
à quoi ça sert, un anneau ?|à pas te perdre.|et si l'anneau se perd ?|on n'en parle pas.
tu sais compter ?|jusqu'à quarante-cinq.|pourquoi quarante-cinq ?|c'est mon nombre de jeux.
t'as déjà vu la mer ?|une fois, de très près.|et ?|mon humain a crié.
moi quand je m'ennuie, je fais tourner un truc.|quel truc ?|un truc qui tourne.|fascinant.|tu veux essayer ?|évidemment.
tu peux garder un secret ?|j'ai seize méga.|c'est beaucoup de secrets.|essaie-moi.
on se ressemble.|tu trouves ?|on est ronds au milieu.|c'est vrai que c'est rare.|extrêmement.
je t'ai manqué ?|on s'est jamais vus.|oui mais avant ça.|alors un peu.
tu fais quoi quand on te regarde pas ?|je suis magnifique en silence.|et quand on te regarde ?|pareil, mais avec les yeux.
j'ai entendu un bruit.|c'était moi.|tu fais du bruit toi ?|quand je suis content.|fais voir.|pas sous pression.
salut.|salut.|c'est tout ?|je suis économe.|d'énergie ?|de mots. et d'énergie.
tu connais le niveau à bulle ?|de nom.|je le suis.|tu es un niveau à bulle ?|à mes heures.
il me regarde ou il te regarde ?|qui ?|l'humain.|incline-toi, on verra.|il a suivi. c'est moi.
j'ai fait un rêve.|raconte.|j'étais une montre.|et ?|on me regardait tout le temps. l'angoisse.|et le bonheur ?|aussi.
tu as quel âge ?|depuis le dernier redémarrage ?|oui.|quatre minutes.|tu es très mûr.
ne bouge pas.|pourquoi ?|j'essaie de calibrer.|calibrer quoi ?|ton calme.
on est combien ?|deux.|et la personne ?|elle compte pas, elle a des jambes.
moi j'aime le mardi.|qu'est-ce qu'il a le mardi ?|personne le secoue.|d'où tu tiens ça ?|statistiques personnelles.
t'es en veille ?|presque.|je te parle.|c'est pour ça, presque.
si tu pouvais avoir un truc ?|un deuxième anneau.|pour quoi faire ?|pendre en diagonale.|audacieux.
qu'est-ce qu'il y a après la poche ?|la table.|et après la table ?|le canapé. on n'en revient pas.
tu veux être mon ami ?|c'est rapide.|j'ai pas beaucoup de batterie.|alors oui.
je viens d'apprendre que je suis étanche.|c'est faux.|ah.|ne teste pas.|trop tard pour les intentions.
tu fais la même tête depuis tout à l'heure.|c'est ma bonne tête.|change un peu.|voilà.|on dirait la même.|c'est la même en mieux.
dis quelque chose d'intelligent.|esp trente-deux.|waouh.|je sais.
parle-moi de ton humain.|il a les mains froides.|le mien me tient trop fort.|on devrait les échanger.|jamais. je l'aime bien.
j'ai une idée.|non.|tu l'as pas entendue.|la dernière finissait sous le canapé.
ça fait quoi d'être en laiton ?|lourd et important.|moi en cristal.|on voit ta carte.|c'est intime.|boutonne-toi.
tu mets combien de temps à te réveiller ?|le temps d'un « hein ? ».|c'est long.|c'est travaillé.
quelqu'un a du wi-fi ?|pourquoi ?|pour avoir l'air occupé.
je fais la lampe torche.|fais voir.|ferme les yeux.|je peux pas, c'est mon écran.|alors profite.
il paraît qu'on peut nous installer des applis.|moi je veux celle qui fait la sieste.|elle existe pas.|je la coderai en dormant.
tu penses qu'ils nous trouvent mignons ?|regarde sa tête.|c'est un oui ?|c'est un « je sors ma carte ».
on fait un duel ?|de quoi ?|morpion.|sur quel écran ?|le mien. tu perds chez moi.
tu as senti ?|quoi ?|il a penché le monde.|c'est son téléphone.|ça reste le monde, pour moi.
j'ai compté ses pas.|combien ?|douze. puis canapé.|journée chargée.
moi je suis timide.|tu parles depuis une heure.|timidement.
c'est quoi l'amour ?|quand il te cherche partout en partant.|et les clés ?|les clés aussi, il les aime. à cause de toi.
tu gardes quoi en premier si la maison brûle ?|moi.|et après ?|encore moi, au cas où.
je me sens rond.|tu es rond au milieu et pointu autour.|une personnalité complexe.
tu veux mon numéro ?|de série ?|j'en ai pas d'autre.|j'accepte.
quand je serai grand, je veux un écran plat.|tu es bombé.|je sais. c'est un rêve.|reste comme tu es, ça grossit les yeux.
tu te souviens de la boîte ?|quelle boîte ?|celle d'où on vient.|il y faisait calme.|trop. je préfère ici.
fais ton regard de vente.|comme ça ?|plus humide.|j'ai pas d'eau.|heureusement.
il vient de scroller.|reste naturel.|je suis un objet.|voilà, parfait.
t'as déjà essayé de pas cligner ?|oui.|record ?|quarante secondes.|et après ?|l'humain a cru à une panne.
le cuivre, ça te tente ?|je suis bien en chrome.|snob.|brillant.
tu as des projets ?|survivre au lave-linge.|ambitieux.|une fois suffit pour rater.
on chante ?|j'ai un haut-parleur, pas de talent.|justement, on essaie.|non.|la la...|j'ai dit non.
je sais quelle heure il est.|quelle heure ?|l'heure d'être adopté.|bien tenté.|c'est mon travail.
tu connais la différence entre toi et une breloque ?|la breloque répond pas.|exact.|parfois je réponds pas non plus.|à dessein. la nuance.
`.trim().split('\n');

  // familles : une même façon de commencer, une suite propre à chaque sujet (rien n'est interchangé au hasard)
  const FAMILLES = [
    [s => `devine qui était dans la poche avec moi.|qui ?|${s}`, [
      'un ticket de métro.|il disait quoi ?|que sa vie était courte.', 'un chewing-gum.|oh non.|on s\'est promis de ne plus jamais en parler.',
      'une pièce de deux euros.|riche.|pas longtemps, elle est partie en pain.', 'un écouteur seul.|triste.|il cherche l\'autre depuis mars.',
      'un trombone.|il fait quoi là ?|lui-même ne sait pas.', 'un bouton de chemise.|il va manquer à quelqu\'un.|il était très détaché.',
      'un bonbon sans papier.|courageux.|collant, surtout.', 'une carte de fidélité.|fidèle ?|à onze enseignes. donc non.',
      'un élastique.|tendu ?|toujours un peu.', 'un reçu de douze mètres.|pour quoi ?|un seul yaourt.',
      'un stylo sans capuchon.|et la doublure ?|on prie pour elle.', 'une clé que personne ne connaît.|elle ouvre quoi ?|elle refuse de le dire.',
      'du sable.|on est en décembre.|il a de la mémoire, le sable.', 'un marron.|pourquoi ?|l\'automne. il s\'attache à des choses.',
      'un briquet.|vous avez parlé ?|il s\'emporte vite.', 'un jeton de caddie.|un confrère.|un anneau aussi. on a sympathisé.',
    ]],
    [s => `j'ai rêvé que j'étais ${s}`, [
      'un grille-pain.|et alors ?|tout le monde m\'attendait le matin.|le rêve.', 'un réverbère.|et alors ?|des chiens. beaucoup de chiens.',
      'une bulle.|et alors ?|pop.|court, comme rêve.', 'un volant.|et alors ?|on me tenait à deux mains.|jaloux.',
      'un nuage.|et alors ?|aucune clé nulle part. l\'horreur.', 'une télécommande.|et alors ?|perdu toute la soirée dans un coussin.',
      'un champignon.|et alors ?|calme. humide. je recommande à moitié.', 'une planète.|et alors ?|une petite lune me tournait autour.|c\'était moi ?|évidemment pas.',
      'un interrupteur.|et alors ?|oui. non. oui. non. épuisant.', 'un poisson rouge.|et alors ?|je découvrais mon bocal toutes les minutes.|enthousiasmant.',
      'un cactus.|et alors ?|personne ne me touchait. reposant.', 'un ascenseur.|et alors ?|des hauts, des bas.|philosophe.',
      'une chaussette.|la droite ?|la seule. quel drame.', 'un feu rouge.|et alors ?|tout le monde me détestait une minute.',
    ]],
    [s => `t'as entendu ?|quoi ?|${s}`, [
      'un frigo.|il ronronne.|il veut peut-être des caresses.', 'une cuillère qui tombe.|quelqu\'un va venir.|quelqu\'un vient toujours, pour les cuillères.',
      'une notification.|c\'est pour toi ?|c\'est jamais pour moi.|courage.', 'un aspirateur.|cache-toi.|je suis accroché.|alors adieu.',
      'la pluie.|on sort pas, alors.|on est des intérieurs.', 'un chat.|il a des vues sur ton anneau.|pas mon anneau.',
      'des clés au loin.|de la famille.|va les saluer.|je tinte d\'ici.', 'un éternuement.|à ses souhaits.|tu crois qu\'il a entendu ?|parle plus fort la prochaine fois.',
      'un micro-ondes qui sonne.|trois fois.|il insiste.|personne n\'y va jamais à la première.', 'une porte.|c\'est le départ.|accroche-toi.|c\'est littéralement mon métier.',
      'un moustique.|il me regarde.|il doit te prendre pour un écran.|il a raison.', 'le silence.|ça s\'entend pas.|chez moi si. je suis très sensible.',
    ]],
    [s => `plus tard, je veux être ${s}`, [
      'astronaute.|pourquoi ?|pour pendre à l\'envers sans qu\'on le voie.', 'boulanger.|avec quelles mains ?|les détails viendront.',
      'phare.|c\'est grand.|j\'ai déjà la lampe torche.', 'chef d\'orchestre.|tu as un bâton ?|un anneau. ils comprendront.',
      'détective.|enquête sur quoi ?|la deuxième chaussette.', 'météo.|la dame ?|la météo elle-même. pouvoir absolu.',
      'bouton d\'ascenseur.|modeste.|on appuie sur moi et les gens montent.', 'juge de morpion.|c\'est un métier ?|avec toi, c\'en est un.',
      'gardien de nuit.|tu dors la nuit.|je garde très détendu.', 'influenceur.|tu as des abonnés ?|une clé et demie.',
      'boussole.|tu sais où est le nord ?|à peu près.|à peu près c\'est pas une boussole.', 'bijou de famille.|tu as une famille ?|je m\'y prends tôt.',
    ]],
    [s => `ton avis sur ${s}`, [
      'les lundis ?|je ne juge pas.|menteur.|je juge en silence.', 'la sauce ?|jamais avant de me toucher.|règle de base.',
      'les chats ?|de beaux yeux.|moins beaux que les tiens.|flatteur.', 'les fermetures éclair ?|dangereuses et fascinantes.|tu en as côtoyé ?|de trop près.',
      'le soleil ?|trop fort pour mon écran.|mets-toi à l\'ombre.|je dépends de ses choix.', 'les portefeuilles ?|fermés d\'esprit.|et de fait.',
      'les autocollants ?|de la concurrence déloyale.|ils collent.|moi je reste libre de pendre.', 'le vent ?|il me fait danser.|tu appelles ça danser ?|avec beaucoup de générosité.',
      'les dimanches ?|on reste sur la table.|immobile.|magnifique.', 'la musique forte ?|mon micro a des limites.|et tes goûts ?|aussi.',
      'les escaliers ?|douze chocs par étage.|tu comptes ?|je subis en comptant.', 'les câbles ?|j\'en ai besoin, je l\'avoue.|dépendant.|rechargeable.',
    ]],
    [s => `j'ai appris un mot : ${s}`, [
      '« sérendipité ».|ça veut dire ?|retrouver tes clés en cherchant autre chose.|j\'étais là.', '« procrastiner ».|c\'est quoi ?|je te dirai demain.',
      '« pendouiller ».|c\'est pendre ?|avec du style.|alors je le fais très bien.', '« bombé ».|comme toi ?|comme mon verre. un peu de respect.',
      '« flâner ».|c\'est quoi ?|aller nulle part exprès.|on est faits pour ça.', '« breloque ».|répète pas ça.|c\'est grave ?|entre nous, c\'est très grave.',
      '« crépuscule ».|l\'heure où ?|l\'heure où il allume la lumière et me cherche.', '« étui ».|menace ?|une maison.|une prison avec du velours.',
      '« porte-bonheur ».|c\'est nous ?|à prouver.|regarde sa tête, c\'est prouvé.', '« giboulée ».|ça se mange ?|ça se prend sur l\'écran.',
    ]],
    [s => `mon humain ${s}`, [
      'me fait tourner autour de son doigt.|la chance.|tu as des goûts étranges.|j\'ai un gyroscope. j\'adore.', 'me parle quand personne écoute.|et tu réponds ?|avec les yeux.|ça suffit toujours.',
      'm\'oublie sur la table.|et toi ?|je fais la tête de l\'oublié.|elle marche ?|à tous les coups.', 'me nettoie avec son tee-shirt.|luxe.|il avait mangé avec.|moins luxe.',
      'joue au serpent aux toilettes.|on en parle pas.|je voudrais pourtant.|non.', 'me montre à tout le monde.|fierté.|quarante fois « regarde ses yeux ».|et tu clignes ?|à la quarantième, je boude.',
      'me secoue quand il s\'ennuie.|violent.|je dis « hé, doucement ».|il recommence ?|évidemment.', 'me met son heure à lui.|c\'est quoi son heure ?|toujours en retard.',
      'dort avec la lumière.|tu fais quoi ?|j\'éteins la mienne, par politesse.', 'me perd au fond du sac.|c\'est profond ?|j\'y ai vu une civilisation.',
    ]],
    [s => `question importante.|je t'écoute.|${s}`, [
      'le rond, c\'est une forme ou un mode de vie ?|les deux.|je m\'en doutais.', 'quand l\'écran s\'éteint, je suis où ?|juste derrière.|derrière quoi ?|derrière le noir. rassure-toi.',
      'un badge a-t-il un côté préféré ?|le devant.|facile.|le dos, on voit mon anneau.', 'est-ce qu\'on grandit ?|non.|jamais ?|seulement dans les zooms.',
      'qui a décidé qu\'on clignait ?|quelqu\'un de gentil.|pourquoi gentil ?|sans ça, on fait peur.', 'deux badges, c\'est une amitié ou une collection ?|à trois, c\'est une collection.|restons deux.',
      'si je change de coque, je suis encore moi ?|tes yeux, oui.|et si je change d\'yeux ?|là, je te demande tes papiers.', 'le bouton un, il fait quoi quand on dort ?|il réveille.|cruel.|utile.',
      'est-ce qu\'on est à la mode ?|demande à la personne.|elle regarde.|c\'est oui.', 'pourquoi quatre formes ?|pour que personne soit jaloux.|je suis jaloux.|de qui ?|des trois autres.',
    ]],
  ];

  // quelques piques d'ouverture et de fin, ajoutées de temps en temps : la même histoire ne sonne pas pareil
  const OUVERTURES = ['psst.', 'eh.', 'dis.', 'au fait.', 'bon.', 'écoute.', 'alors.', 'tiens.'];
  const FINS = ['…voilà.', 'on en reparle.', 'garde ça pour toi.', 'bref.', 'quelle histoire.', 'je note.', 'intéressant.', 'bon, on pend ?'];
  const DEBUT = 'psst.|quoi ?|on va avoir un humain.|trop hâte.|chacun son tour.|après toi.';

  const CORPS = [...ECRITES, ...FAMILLES.flatMap(([debut, sujets]) => sujets.map(debut))];

  // ordre mélangé, le même d'une visite à l'autre tant qu'il n'est pas épuisé
  let etat = JSON.parse(localStorage.getItem('badge_causerie') || 'null') ?? { graine:Math.floor(Math.random() * 1e9), rang:0 };
  function ordre(graine) {
    let g = graine;
    const alea = () => (g = (g * 48271) % 2147483647) / 2147483647, l = CORPS.map((_, i) => i);
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  let suite = ordre(etat.graine || 1);

  function prochaine() {
    if (etat.rang >= suite.length) { etat = { graine:etat.graine + 1, rang:0 }; suite = ordre(etat.graine); }
    const lignes = CORPS[suite[etat.rang++]].split('|');
    localStorage.setItem('badge_causerie', JSON.stringify(etat));
    const tirer = l => l[Math.floor(Math.random() * l.length)];
    let qui = Math.random() < .5 ? 0 : 1;
    const repliques = lignes.map(texte => ({ qui:(qui ^= 1), texte }));
    if (Math.random() < .22) repliques.unshift({ qui:repliques[0].qui, texte:tirer(OUVERTURES) });
    if (Math.random() < .22) repliques.push({ qui:repliques.at(-1).qui ^ 1, texte:tirer(FINS) });
    return repliques;
  }

  let file = [], actuelle = null, finParole = 0, finSilence = 0, dernier = 0, premiere = true;
  // à appeler à chaque image pendant la rencontre : { qui:0|1, texte } quand quelqu'un parle, sinon null
  function ecouter(ms) {
    if (ms - dernier > 1500) {  // on vient d'arriver : ils commencent une conversation
      file = premiere ? DEBUT.split('|').map((texte, i) => ({ qui:i % 2, texte })) : prochaine();
      premiere = false;
      actuelle = null;
      finParole = 0;
      finSilence = ms + 500;
    }
    dernier = ms;
    if (ms >= finSilence) {
      if (!file.length) {
        file = prochaine();
        finSilence = ms + 1200 + Math.random() * 1400;  // ils se regardent un moment
        return (actuelle = null);
      }
      actuelle = file.shift();
      finParole = ms + 800 + actuelle.texte.length * 52;
      finSilence = finParole + 260;
    }
    return actuelle && ms < finParole ? actuelle : null;
  }

  return { ecouter, nombre:CORPS.length };
})();
