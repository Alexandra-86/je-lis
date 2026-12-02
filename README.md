# Je lis !

Application d’apprentissage des lettres et de préparation à la lecture : une petite appli web pour apprendre à lire en jouant, pensée pour une tablette.

**Lien :** https://alexandra-86.github.io/je-lis/

- **Niveau 1, lettres et syllabes** : voyelles, consonnes, syllabes simples, les sons (ou, on, an, in, oi, ch), puis les syllabes difficiles (bra, sel…). Les lettres s'affichent en capitale, en minuscule et en cursive.
- **Niveau 2, petites phrases** : l'enfant lit une phrase, puis répond à une question pour vérifier qu'il a compris.
- L'enfant lit à voix haute : **si c'est juste**, la carte devient verte. **Sinon**, la bonne prononciation est lue et la carte revient un peu plus tard.
- **Toutes les 10 bonnes réponses**, une surprise (feu d'artifice, ballons à éclater ou memory), puis un autocollant pour l'album.
- **Niveau 3, les nombres** : de 0 à 9, de 10 à 20, les dizaines, jusqu'à 99 (25, 35, 54, avec les pièges 70 et 90), les centaines, puis les milliers.
- **Calcul**, rangé par opération, du plus facile au plus difficile :
  - *Additions* : jusqu'à 5, jusqu'à 10, les doubles, jusqu'à 20 sans retenue, passer la dizaine, deux chiffres sans puis avec retenue, les centaines.
  - *Soustractions* : jusqu'à 5, jusqu'à 10, jusqu'à 20 sans retenue, passer la dizaine, deux chiffres sans puis avec retenue.
  - *Multiplications* : tables de 2 et de 10, de 5, de 3 et 4, de 6 et 7, de 8 et 9, puis deux chiffres par un chiffre.
  - *Divisions* (toujours sans reste) : par 2, par 5 et 10, par 3 et 4, par 6 à 9.
  L'enfant tape le résultat au pavé de chiffres (*Je calcule*) ou le dit à voix haute (*Je dis le résultat*). Le bouton haut-parleur lit l'opération.
- La carte des étapes a trois onglets : **Lire**, **Nombres**, **Calcul**.
- **Deux façons de jouer chaque étape** :
  - *Je lis* : l'enfant lit à voix haute, le micro (ou un adulte) vérifie.
  - *J'écoute et je trouve* : l'appli dit une lettre, une syllabe ou un nombre, et l'enfant le touche sur l'alphabet (de A à Z ou rangé comme un clavier AZERTY), le choisit parmi quatre syllabes, ou tape le nombre sur un pavé de chiffres. Un clavier branché marche aussi. Pas besoin de micro.
- **Plusieurs enfants** : chacun a son profil et sa progression.

## Utilisation

Ouvrir la page publiée par GitHub Pages.

**Astuce micro** : la reconnaissance vocale des navigateurs comprend mal un son isolé très court. L'enfant dit la lettre seule (« bé »). Si le navigateur ne la comprend pas, l'appli suggère, sans l'imposer, de dire « la lettre B », que la reconnaissance comprend mieux. Les deux formes sont toujours acceptées, et l'adulte peut choisir « la lettre… » comme consigne dans l'espace parents. Les syllabes se lisent deux fois (« mi… mi »). Si l'appli n'a pas compris, un lien « Adulte : valider à la main » apparaît.

**Résultats et révision** : l'espace parents montre, étape par étape et pour chaque sens (je lis / j'écoute et je trouve), les réponses justes et les erreurs pour chaque lettre, syllabe, phrase et nombre, avec ce que le micro a entendu ou ce que l'enfant a choisi. Les éléments à retravailler sont en orange. Le bouton « Lancer la révision des erreurs » (aussi en tête de la carte des étapes) fait travailler seulement ces éléments, jusqu'à ce qu'ils soient réussis plus souvent que ratés.

Pour l'écoute automatique :

- **iPad / iPhone** : Safari, avec la dictée activée (Réglages › Général › Clavier › Activer la dictée). Au premier essai, autoriser le micro et la reconnaissance vocale.
- **Android / ordinateur** : Chrome. Autoriser le micro au premier essai.
- Ailleurs (Firefox…), **un adulte valide** la lecture avec les boutons « Bien lu » / « Pas encore ».

**Espace parents** : garder le doigt appuyé sur le bouton réglages (en haut à droite). On y trouve le mode de validation, l'affichage des lettres, la vitesse de la voix, l'ouverture de toutes les étapes et la remise à zéro.

## Vie privée et sécurité

- **Aucun serveur, aucun compte, aucun cookie, aucune mesure d'audience.** Le prénom et la progression restent dans le navigateur de l'appareil (localStorage).
- **Pas de ressource externe** : les polices sont hébergées avec l'appli, rien n'est chargé depuis Google ou un CDN.
- **Politique de sécurité stricte** (Content-Security-Policy) : seuls les fichiers de ce dépôt peuvent s'exécuter, et la page ne peut contacter aucun autre site.
- Les données relues au démarrage sont contrôlées et nettoyées. Tout texte affiché est échappé.
- **La reconnaissance vocale** est fournie par le navigateur. Pour transcrire la voix, il peut envoyer l'enregistrement à son propre service : Google pour Chrome, Apple pour Safari (parfois sur l'appareil).

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | Écrans et styles |
| `core.js` | Contenu pédagogique et comparaison phonétique de ce qui a été entendu |
| `app.js` | Profils, parcours, micro, voix, récompenses, espace parents |
| `fonts/` | Andika, Fredoka et Playwrite FR Trad, sous licence SIL Open Font License 1.1 (fichiers `OFL-*.txt`) |
