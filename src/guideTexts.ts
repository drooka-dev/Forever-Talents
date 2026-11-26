// Textes du guide : intention de chaque mode et lecture de chaque build par spécialisation.
// Les chiffres (gains, écarts, popularité) sont calculés côté Rust à partir des données.

export type Mode = "pvp" | "pve" | "pex";

export const MODES: Record<Mode, { label: string; title: string; intro: string }> = {
  pvp: {
    label: "PvP",
    title: "Joueur contre joueur",
    intro:
      "Les combats sont courts et l'adversaire réagit : on cède une partie des dégâts bruts contre du contrôle (étourdissements, silences, ralentissements), de la survie et de la mobilité. Un talent qui te garde en vie pendant les dix premières secondes vaut plus qu'un bonus de dégâts sur trois minutes.",
  },
  pve: {
    label: "PvE",
    title: "Donjons et raids",
    intro:
      "La cible ne fuit pas et le groupe se charge du contrôle : chaque point va aux dégâts soutenus, aux soins par point de mana, ou à la menace et à la réduction des dégâts pour un tank. Les bonus qui profitent à tout le groupe (auras, affaiblissements de la cible) passent en priorité.",
  },
  pex: {
    label: "PEX",
    title: "Montée en niveau (1–60)",
    intro:
      "Pour monter vite, on tue vite et on enchaîne sans pause : dégâts réguliers, auto-soin, régénération et talents qui gèrent plusieurs monstres. Le build affiché est celui atteint au niveau 60.",
  },
};

type SpecText = { role: string } & Record<Mode, string>;

// Une entrée par arbre, dans l'ordre des arbres de la classe.
export const SPECS: Record<string, SpecText[]> = {
  warrior: [
    {
      role: "Dégâts au corps à corps à l'arme à deux mains, autour de Frappe mortelle.",
      pvp: "Frappe mortelle réduit les soins reçus par la cible et Brise-genou amélioré 3/3 peut l'immobiliser : on garde la pression sur un soigneur ou un fuyard. Spearing Strike remplace les talents de rendement du raid.",
      pve: "31 points en Armes pour Frappe mortelle et Weaponmaster 5/5, puis 20 en Fureur pour Reckless Swings et Exécution améliorée : le maximum de dégâts sur une cible qui ne bouge pas.",
      pex: "Frappe mortelle et Attaques circulaires pour les packs : une arme à deux mains tue vite sans dépendre d'un soigneur.",
    },
    {
      role: "Dégâts au corps à corps avec deux armes, autour de Sanguinaire et Rafale.",
      pvp: "Gore Drinker et Interception améliorée prennent la place de Reckless Swings : un profil tourné vers la survie et le collage à la cible.",
      pve: "33 points en Fureur pour Sanguinaire, Rafale 3/3 et Spécialisation Ambidextrie 5/5 ; Empaler côté Armes augmente les dégâts des coups critiques.",
      pex: "Sanguinaire et Improved Whirlwind accélèrent les packs ; confortable dès que tu as deux bonnes armes.",
    },
    {
      role: "Tank : encaisser et garder la menace, autour de Heurt de bouclier.",
      pvp: "Coup de bouclier amélioré et Mur protecteur amélioré : un profil défensif pour protéger un porteur de drapeau ou un soigneur.",
      pve: "35 points en Protection pour Heurt de bouclier et Bastion 5/5 ; le reste en Armes pour la menace et les dégâts de base.",
      pex: "Plus lent en solo, mais Vanguard et Heurt de bouclier rendent les donjons très sûrs si tu montes en tankant.",
    },
  ],
  paladin: [
    {
      role: "Soins directs puissants et Horion sacré.",
      pvp: "Même cœur que le raid (Light's Vigil, Puissance sacrée 5/5), avec 19 points en Protection pour mieux encaisser quand l'équipe adverse te cible.",
      pve: "35 points en Sacré : Light's Vigil, Infusion of Light et Boundless Light maximisent les soins et la mana sur toute la durée d'un combat.",
      pex: "Sacré + 20 points en Vindicte : Horion sacré soigne ou frappe, et Sacred Arbiter donne des dégâts corrects en solo.",
    },
    {
      role: "Tank : menace Sacré et bouclier, autour de Bouclier sacré.",
      pvp: "Rétribution 5/5 et Stoicism à la place des talents de menace, inutiles en PvP : on renvoie des dégâts et on tient plus longtemps.",
      pve: "Bouclier sacré, Fureur vertueuse améliorée et Iron Creed pour tenir la menace sur plusieurs cibles ; Anticipation réduit les coups reçus.",
      pex: "Leveling en tank : très résistant, idéal pour rassembler plusieurs monstres et les tuer ensemble.",
    },
    {
      role: "Dégâts au corps à corps avec sceaux et jugements.",
      pvp: "37 points en Vindicte + 14 en Protection : Repentir pour contrôler, Œil pour œil pour punir les coups critiques adverses.",
      pve: "Champion of the Light 5/5, Vengeance et Unsealed Wrath : le maximum de dégâts avec une arme à deux mains.",
      pex: "Le grand classique pour monter : Sacred Arbiter et Infusion of Light côté Sacré rendent l'auto-soin presque gratuit.",
    },
  ],
  hunter: [
    {
      role: "Dégâts à distance portés par le familier.",
      pvp: "Lien spirituel soigne le chasseur et son familier, Intimidation étourdit ; 13 points en Survie pour les talents défensifs.",
      pve: "Frénésie, Férocité et Courroux bestial rendent le familier très fort ; 20 points en Précision vont chercher Aura de précision et Tirs mortels.",
      pex: "Souvent la spé de leveling la plus rapide : le familier encaisse pendant que tu tires, sans temps morts.",
    },
    {
      role: "Dégâts à distance centrés sur les tirs du chasseur.",
      pvp: "Sniper Shot pour le burst et Flèche de dispersion pour le contrôle ; 18 points en Survie pour mieux tenir au corps à corps.",
      pve: "Le build Raid joue sans familier : Barrage, Spécialisation Arme à distance et Sniper Shot concentrent les dégâts sur tes tirs.",
      pex: "20 points en Maîtrise des bêtes pour un familier solide, puis Précision jusqu'à Sniper Shot.",
    },
    {
      role: "Dégâts physiques entre distance et corps à corps, avec pièges.",
      pvp: "Contre-attaque, Strider Kick et Réflexes éclairs : survivre et répondre quand l'ennemi arrive au contact.",
      pve: "Predator's Edge 5/5, Expose Prey et Lacerating Strikes, avec Survival Tactics et Resourcefulness pour les pièges.",
      pex: "20 points en Maîtrise des bêtes pour le familier, puis Survie jusqu'à Lacerating Strikes.",
    },
  ],
  rogue: [
    {
      role: "Dégâts sur une seule cible avec poisons et Mutilate.",
      pvp: "Les 20 points de Combat partent en Finesse : Frappe fantomatique, Insaisissable et Quick Getaway pour esquiver et s'échapper.",
      pve: "Mutilate, Sceller le destin et Poisons abjects 5/5, puis Combat pour Expertise des armes et Agressivité.",
      pex: "Sang froid et Mutilate tuent vite une cible ; Frappes implacables limite les temps morts.",
    },
    {
      role: "Dégâts réguliers avec les armes, autour de Poussée d'adrénaline et Déluge de lames.",
      pvp: "20 points en Finesse plutôt qu'en Assassinat : survie et évasion au lieu des dégâts des poisons.",
      pve: "Hack and Slash, Flash of Steel et Poussée d'adrénaline ; Déluge de lames quand plusieurs ennemis sont groupés.",
      pex: "La spé de leveling la plus stable : beaucoup de dégâts constants et Déluge de lames pour les packs.",
    },
    {
      role: "Ouvertures depuis le camouflage et contrôle, jusqu'à Death Mark.",
      pvp: "Préparation réinitialise tes techniques de survie et Sens aiguisés aide contre les autres furtifs : la spé la plus complète en PvP.",
      pve: "Boot Knife 5/5 et Death Mark ; Hémorragie augmente les dégâts physiques de tout le groupe sur la cible.",
      pex: "Hémorragie comme générateur de points de combo, Préparation pour les situations dangereuses.",
    },
  ],
  priest: [
    {
      role: "Soins préventifs avec boucliers et Penance.",
      pvp: "Brûlure de mana améliorée vide les lanceurs de sorts adverses ; Divine Aegis et Penance gardent ta cible en vie.",
      pve: "Renewed Hope, Divine Aegis et Infusion de puissance : excellent sur un tank ou pour soutenir un lanceur de sorts.",
      pex: "Penance soigne ou blesse : plus lent que l'Ombre mais très sûr.",
    },
    {
      role: "Soins de groupe et Esprit de rédemption.",
      pvp: "Même socle que le raid (Guidance spirituelle, Prayer of Mending), allégé des talents d'efficacité de mana pour gagner en réactivité.",
      pve: "Guidance spirituelle, Soins spirituels et Prayer of Mending : les soins de groupe les plus efficaces.",
      pex: "Difficile en solo : à réserver si tu montes en donjon comme soigneur.",
    },
    {
      role: "Dégâts de sorts d'ombre sur la durée.",
      pvp: "Silence coupe les lanceurs de sorts et 15 points en Sacré renforcent la survie ; Étreinte vampirique soigne pendant qu'on frappe.",
      pve: "Forme d'Ombre, Ténèbres 5/5 et Dark Inspiration ; Tissage de l'ombre augmente les dégâts d'ombre subis par la cible.",
      pex: "La spé prêtre la plus rapide pour monter : Étreinte vampirique supprime presque toutes les pauses.",
    },
  ],
  shaman: [
    {
      role: "Dégâts de sorts : Éclair et Chaîne d'éclairs.",
      pvp: "19 points en Amélioration pour Robustesse et Loup fantôme amélioré : plus de vie et un repositionnement plus rapide.",
      pve: "Lightning Overload, Fureur élémentaire et Lightning Mastery ; 19 points en Restauration pour le Totem de Vague de mana.",
      pex: "Call of Thunder et Lightning Overload tuent à distance avant le contact ; Maîtrise des marées économise la mana.",
    },
    {
      role: "Dégâts au corps à corps avec Frappe-tempête et Maelstrom.",
      pvp: "Earthbound et Loup fantôme amélioré pour le placement ; Maelstrom Weapon permet des sorts rapides en plein combat.",
      pve: "Improved Stormstrike, Maelstrom Weapon 5/5 et Rage of the Farseer, avec Rafale 5/5 pour la vitesse d'attaque.",
      pex: "Rafale et Maelstrom Weapon : bons dégâts et sorts rapides pour enchaîner.",
    },
    {
      role: "Soins avec Riptide et Chaîne de soins.",
      pvp: "19 points en Amélioration (Robustesse, Loup fantôme amélioré) pour survivre quand on te cible.",
      pve: "45 points en Restauration en raid : Totems de restauration 5/5 et Maîtrise des marées pour la mana, Riptide pour les urgences.",
      pex: "Rapidité de la nature et Riptide, avec 20 points en Élémentaire pour pouvoir tuer en solo.",
    },
  ],
  mage: [
    {
      role: "Dégâts d'arcanes, autour de Pouvoir des arcanes.",
      pvp: "Arcane Shielding et Contresort amélioré : survie et interruption ; Présence spirituelle pour un sort instantané au bon moment.",
      pve: "Jusqu'à 38 points en Arcanes : Esprit des arcanes, Instabilité des arcanes et Pouvoir des arcanes, plus Contresort amélioré.",
      pex: "Arcanes + Givre : Bloc de glace et Fracasser sécurisent les combats.",
    },
    {
      role: "Dégâts de feu explosifs avec Combustion.",
      pvp: "21 points en Arcanes pour Présence spirituelle et Arcane Shielding ; Vague explosive repousse les ennemis au contact.",
      pve: "Heating Up, Masse critique et Combustion tirent le meilleur parti des coups critiques.",
      pex: "Vague explosive pour les packs, Brûlure améliorée et Maître des éléments pour la mana.",
    },
    {
      role: "Contrôle et dégâts de givre.",
      pvp: "Barrière de glace et Fingers of Frost, plus Arcane Shielding : le mage le plus difficile à tuer.",
      pve: "Froid hivernal 5/5 augmente les chances de critique des sorts de givre sur la cible ; Cône de froid amélioré pour les packs.",
      pex: "Les ralentissements et Barrière de glace rendent le leveling très sûr.",
    },
  ],
  warlock: [
    {
      role: "Dégâts sur la durée avec malédictions et corruptions.",
      pvp: "Malédiction de fatigue ralentit la cible, et 14 points en Démonologie renforcent le démon.",
      pve: "40 points en Affliction : Malevolence 5/5, Maîtrise de l'ombre et Wrack ; 11 points en Destruction.",
      pex: "Siphon de vie et Tombée de la nuit : on se soigne en tuant, sans pauses.",
    },
    {
      role: "Dégâts portés par le démon et Demonic Pact.",
      pvp: "Improved Felhunter contre les lanceurs de sorts, et Lien spirituel partage une partie des dégâts reçus avec le démon.",
      pve: "Maître démonologue 5/5, Demonic Knowledge et Demonic Pact, qui profite aussi au groupe.",
      pex: "Lien spirituel et un démon qui encaisse : très robuste en solo.",
    },
    {
      role: "Gros dégâts directs de feu et d'ombre.",
      pvp: "Intensité limite le recul des incantations quand on te frappe ; Conflagration et Incinerate pour le burst.",
      pve: "Shadow and Flame 5/5, Fire and Brimstone et Incinerate pour maximiser les sorts directs.",
      pex: "Conflagration et Bane of Havoc, avec 15 points en Démonologie pour un démon plus solide.",
    },
  ],
  druid: [
    {
      role: "Dégâts de sorts nature et arcanes en Forme de sélénien.",
      pvp: "Overgrowth prend la place de Feu stellaire amélioré : moins de dégâts sur les longues incantations, plus d'utilité.",
      pve: "Eclipse, Fureur lunaire et Feu stellaire amélioré 5/5 : on alterne les sorts pour garder Eclipse active.",
      pex: "Essaim d'insectes et Grâce de la nature, avec Tranquillité d'esprit pour la mana.",
    },
    {
      role: "Tank en forme d'Ours ou dégâts en forme de Félin.",
      pvp: "Même socle que le Félin de raid (Shifting Power, Rend and Tear) : burst et mobilité.",
      pve: "Deux versions : Ours avec Natural Reaction et Primal Bite en donjon, Félin avec Shifting Power et Rend and Tear en raid.",
      pex: "Hybride Félin/Ours : Primal Bite et Shifting Power ensemble pour changer de rôle selon la situation.",
    },
    {
      role: "Soins sur la durée avec Wild Growth et Récupération.",
      pvp: "14 points en Combat farouche plutôt qu'en Équilibre pour mieux survivre en forme animale.",
      pve: "Rétablissement amélioré 5/5 et Wild Growth ; Rapidité de la nature pour un soin d'urgence.",
      pex: "20 points en Équilibre pour pouvoir tuer en solo.",
    },
  ],
};
