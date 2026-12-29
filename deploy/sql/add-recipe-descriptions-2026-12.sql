-- Descriptions des recettes du catalogue (résumé, temps, difficulté, étapes).
-- Idempotent et sans écrasement : ne remplit que les descriptions vides.
BEGIN;

UPDATE meals m SET description = v.description
FROM (VALUES
  ($n$Bagel saumon & cream cheese$n$, $d$Bagel garni façon New York, sans cuisson. 5 min · facile.

1. Coupe le bagel en deux et toaste-le légèrement.
2. Tartine généreusement de cream cheese.
3. Ajoute le saumon fumé et l'oignon rouge en fines lamelles.
4. Poivre, referme.

Astuce : un filet de citron sur le saumon relève tout.$d$),
  ($n$Baked boursin pasta$n$, $d$La version Boursin des pâtes feta virales. 30 min · facile.

1. Dans un plat, mets les tomates cerises et l'ail, un filet d'huile, sel, poivre.
2. Pose le Boursin au centre, 25 min à 200 °C.
3. Pendant ce temps, cuis les pâtes ; garde un peu d'eau de cuisson.
4. Écrase Boursin et tomates, mélange avec les pâtes et un peu d'eau de cuisson.$d$),
  ($n$Baked feta pasta$n$, $d$Les pâtes à la feta rôtie, LE plat viral. 35 min · facile.

1. Dans un plat, tomates cerises, ail écrasé, huile d'olive, sel, poivre.
2. Pose la feta entière au centre, 30 min à 200 °C.
3. Cuis les pâtes pendant ce temps.
4. Écrase feta et tomates, mélange avec les pâtes et le basilic.$d$),
  ($n$Bavette à l'échalote & frites$n$, $d$Le classique du bistrot. 25 min · facile.

1. Lance les frites au four selon le paquet.
2. Sors la bavette 15 min avant, saisis-la à feu très vif 2-3 min par face.
3. Laisse-la reposer sous alu ; dans la même poêle, fonds l'échalote émincée dans le beurre.
4. Déglace d'un trait d'eau ou de vin, nappe la viande.

Astuce : sale la viande juste avant de la cuire, jamais la veille.$d$),
  ($n$Bibimbap bœuf$n$, $d$Bol coréen riz, bœuf, légumes et œuf. 35 min · élaboré.

1. Cuis le riz.
2. Taille carotte et courgette en bâtonnets, poêle-les séparément 3 min.
3. Fais revenir le bœuf avec la sauce soja.
4. Cuis un œuf au plat.
5. Dresse : riz, légumes et bœuf en quartiers, œuf au centre, gochujang et sésame.

Astuce : mélange tout au moment de manger, c'est le principe.$d$),
  ($n$Blanquette de veau$n$, $d$Le plat du dimanche, sauce blanche crémeuse. 2 h · moyen.

1. Couvre le veau d'eau froide, porte à ébullition, écume.
2. Ajoute carotte, sel, poivre, laisse frémir 1 h 30.
3. Fais revenir les champignons à part.
4. Roux : beurre + farine, puis mouille avec le bouillon filtré.
5. Hors du feu, ajoute la crème, remets viande, carotte et champignons.

Astuce : encore meilleure réchauffée le lendemain.$d$),
  ($n$Bowl poulet teriyaki$n$, $d$Poulet laqué sucré-salé sur riz. 25 min · facile.

1. Cuis le riz.
2. Coupe le poulet en morceaux, dore-le 6-8 min à la poêle.
3. Verse la sauce teriyaki, laisse réduire 2 min pour napper.
4. Sers sur le riz avec le concombre en tranches et le sésame.$d$),
  ($n$Brochettes poulet-poivron & riz$n$, $d$Brochettes d'été, au barbecue ou à la poêle. 30 min · facile.

1. Coupe poulet, poivron et oignon rouge en gros cubes.
2. Mélange avec huile, sel, poivre, paprika si tu en as ; 10 min de marinade.
3. Enfile sur les piques en alternant.
4. 10-12 min au barbecue, à la plancha ou à la poêle, en tournant.
5. Sers avec le riz.$d$),
  ($n$Buddha bowl poulet-avocat$n$, $d$Bol complet et frais. 25 min · facile.

1. Cuis le riz, laisse tiédir.
2. Poêle le poulet en lamelles 6 min.
3. Râpe la carotte, tranche le concombre et l'avocat.
4. Dispose tout par quartiers sur le riz.
5. Arrose de sauce soja, parsème de sésame.$d$),
  ($n$Burger maison$n$, $d$Le burger du soir, simple et efficace. 15 min · facile.

1. Cuis le steak à la poêle, 2-3 min par face.
2. Pose le fromage dessus en fin de cuisson pour qu'il fonde.
3. Toaste les pains coupés.
4. Monte : pain, steak fromage, sauce et crudités selon le frigo.$d$),
  ($n$Burrito bowl$n$, $d$Le burrito sans tortilla, en bol. 25 min · facile.

1. Cuis le riz.
2. Fais revenir le bœuf haché avec sel, poivre, cumin ou paprika.
3. Égoutte le maïs, coupe tomate et avocat en dés.
4. Dans un bol : riz, bœuf, maïs, tomate, avocat, cheddar râpé.

Astuce : un filet de citron vert et une cuillère de crème, et c'est parfait.$d$),
  ($n$Bœuf Wellington individuel$n$, $d$Filet de bœuf en croûte feuilletée, version portion. 1 h · élaboré.

1. Saisis le filet 1 min par face, badigeonne de moutarde, laisse refroidir.
2. Hache les champignons, fais-les cuire à sec jusqu'à évaporation complète.
3. Étale le jambon de pays, puis les champignons, roule le filet dedans.
4. Enveloppe dans la pâte feuilletée, soude, dore au jaune d'œuf.
5. 20-25 min à 200 °C, 5 min de repos avant de couper.

Astuce : 20 min au frigo avant le four, sinon la pâte se détend.$d$),
  ($n$Bœuf bourguignon$n$, $d$Le mijoté au vin rouge, parfait en batch cooking. 3 h · moyen.

1. Fais dorer les lardons, réserve ; saisis le bœuf en cubes par petites quantités.
2. Ajoute oignon et carotte, saupoudre de farine, remue 1 min.
3. Mouille avec le vin rouge et un peu d'eau à hauteur, sel, poivre, thym.
4. Couvre et laisse mijoter 2 h 30 à feu doux.
5. Remets les lardons en fin de cuisson.

Astuce : encore meilleur le lendemain.$d$),
  ($n$Cacio e pepe$n$, $d$Pâtes romaines au pecorino et poivre. 15 min · moyen.

1. Cuis les pâtes dans peu d'eau, garde une louche d'eau de cuisson.
2. Toaste beaucoup de poivre concassé dans le beurre.
3. Hors du feu, mélange pecorino râpé fin et eau de cuisson tiède pour faire une crème.
4. Ajoute les pâtes, mélange vite.

Astuce : jamais sur le feu, sinon le fromage fait des grumeaux.$d$),
  ($n$Cannellonis ricotta-épinards$n$, $d$Pâtes farcies gratinées, végétariennes. 50 min · élaboré.

1. Fais dégeler et presse bien les épinards.
2. Mélange-les à la ricotta, sel, poivre, muscade.
3. Remplis les cannellonis crus avec une poche ou une cuillère.
4. Couvre de tomate concassée, puis de mozzarella.
5. 35 min à 180 °C.$d$),
  ($n$Carbonara aux pâtes fraîches maison$n$, $d$Pâtes fraîches faites main, sauce carbonara. 1 h · élaboré.

1. Pâte : farine et 1 œuf, pétris 8 min, 30 min de repos sous film.
2. Étale très fin et taille des tagliatelles.
3. Dore les lardons à sec.
4. Bats le second œuf avec le parmesan et du poivre.
5. Cuis les pâtes 2 min, mélange hors du feu avec lardons, œuf et un peu d'eau de cuisson.$d$),
  ($n$Cassoulet$n$, $d$Cassoulet en boîte, pour les soirs sans envie. 15 min · facile.

1. Verse le cassoulet dans une casserole.
2. Réchauffe 10-15 min à feu doux en remuant doucement.

Astuce : 15 min au four à 180 °C avec un peu de chapelure dessus, c'est meilleur.$d$),
  ($n$Club sandwich poulet-jambon$n$, $d$Sandwich à étages, toasté. 15 min · facile.

1. Poêle le poulet en lamelles.
2. Toaste les 3 tranches de pain de mie.
3. Étage 1 : mayo, laitue, poulet. Étage 2 : mayo, jambon, tomate.
4. Pique avec des cure-dents, coupe en triangles.$d$),
  ($n$Coquillettes jambon-comté$n$, $d$Le réconfort lyonnais. 15 min · facile.

1. Cuis les coquillettes.
2. Coupe le jambon en dés, râpe le comté.
3. Égoutte, remets dans la casserole avec le beurre, le jambon et le comté.
4. Mélange jusqu'à ce que ça file, poivre.$d$),
  ($n$Cordon bleu & pâtes$n$, $d$Cordon bleu surgelé et pâtes, ultra rapide. 15 min · facile.

1. Cuis le cordon bleu à la poêle ou au four selon le paquet.
2. Cuis les pâtes en même temps.
3. Sers avec un filet de beurre ou de sauce tomate.$d$),
  ($n$Cordon bleu maison & purée$n$, $d$Le vrai cordon bleu fait maison. 45 min · élaboré.

1. Ouvre l'escalope en portefeuille, aplatis-la.
2. Garnis d'une tranche de jambon et du gruyère, referme.
3. Pane : farine, œuf battu, chapelure.
4. Dore 5 min par face dans le beurre, à feu moyen.
5. Purée : pommes de terre cuites écrasées avec le lait chaud et le beurre.$d$),
  ($n$Couscous Rapidos$n$, $d$Couscous express à partir de la boîte. 15 min · facile.

1. Réchauffe le contenu de la boîte dans une casserole.
2. Verse la semoule dans un bol, couvre du même volume d'eau bouillante salée.
3. Couvre 5 min, égrène à la fourchette avec une noix de beurre.$d$),
  ($n$Croque-madame$n$, $d$Le croque-monsieur avec son œuf. 15 min · facile.

1. Beurre les tranches de pain à l'extérieur.
2. Garnis de jambon et de gruyère, referme.
3. Dore à la poêle 3 min par face, ou 10 min au four.
4. Pose un œuf au plat dessus.$d$),
  ($n$Croque-monsieur$n$, $d$Le croque classique. 15 min · facile.

1. Beurre les tranches de pain à l'extérieur.
2. Jambon et gruyère entre les deux, un peu de gruyère dessus.
3. 10 min au four à 200 °C, ou à la poêle 3 min par face.$d$),
  ($n$Croque-monsieur & taboulé$n$, $d$Croque chaud et taboulé frais. 15 min · facile.

1. Beurre les tranches de pain à l'extérieur, garnis de jambon et de gruyère.
2. 10 min au four à 200 °C, ou à la poêle.
3. Sers avec le taboulé bien frais.$d$),
  ($n$Croque-monsieur gratiné au four$n$, $d$Croque nappé de béchamel, façon brasserie. 30 min · moyen.

1. Béchamel : beurre fondu, farine, puis le lait petit à petit, jusqu'à épaississement.
2. Monte : pain, béchamel, jambon, gruyère, pain.
3. Recouvre de béchamel et du reste de gruyère.
4. 15 min à 200 °C, jusqu'à ce que ce soit bien doré.$d$),
  ($n$Croziflette$n$, $d$La tartiflette aux crozets. 40 min · facile.

1. Cuis les crozets 15 min dans l'eau salée.
2. Fais revenir oignon et lardons.
3. Mélange crozets, lardons, oignon et crème dans un plat.
4. Couvre de reblochon coupé en deux dans l'épaisseur.
5. 20 min à 200 °C.$d$),
  ($n$Crunchwrap maison$n$, $d$Tortilla pliée et croustillante, façon fast-food. 20 min · facile.

1. Fais revenir le bœuf haché avec sel et épices.
2. Au centre d'une grande tortilla : bœuf, cheddar, cream cheese, laitue, tomate.
3. Pose un morceau de la seconde tortilla dessus, replie les bords en plis vers le centre.
4. Dore 2-3 min par face à la poêle, côté plis en premier.$d$),
  ($n$Dirty cabbage, saucisse & épices cajun$n$, $d$Le chou « dirty » à la saucisse, viral en 2026. 25 min · facile.

1. Émince finement le chou et l'oignon.
2. Dore la saucisse en rondelles dans le beurre, réserve.
3. Fais fondre chou et oignon 10-12 min dans la même poêle, avec les épices cajun.
4. Remets la saucisse, mélange, rectifie le sel.$d$),
  ($n$Endives au jambon$n$, $d$Le gratin d'hiver du Nord. 50 min · moyen.

1. Cuis les endives 15 min à la vapeur ou à l'eau, égoutte et presse-les bien.
2. Béchamel : beurre, farine, puis le lait petit à petit.
3. Roule chaque endive dans une tranche de jambon.
4. Mets-les dans un plat, nappe de béchamel, couvre de gruyère.
5. 25 min à 200 °C.

Astuce : bien presser les endives, sinon le gratin rend de l'eau.$d$),
  ($n$Escalope milanaise & pâtes$n$, $d$Escalope panée au parmesan. 30 min · moyen.

1. Aplatis l'escalope.
2. Pane : farine, œuf battu, chapelure mélangée au parmesan.
3. Dore 3-4 min par face dans de l'huile ou du beurre.
4. Sers avec les pâtes et un quartier de citron.$d$),
  ($n$Fajitas poulet$n$, $d$Tortillas garnies, à monter à table. 25 min · facile.

1. Émince poulet, poivron et oignon en lanières.
2. Saisis le poulet à feu vif avec les épices fajitas.
3. Ajoute poivron et oignon, 5 min, ils restent un peu croquants.
4. Réchauffe les tortillas, garnis avec la crème.$d$),
  ($n$Fondue savoyarde$n$, $d$Le dîner convivial d'hiver. 25 min · facile.

1. Frotte le caquelon avec la gousse d'ail.
2. Fais chauffer le vin blanc, ajoute le fromage petit à petit en remuant en 8.
3. Quand c'est lisse et filant, mets sur le réchaud.
4. Trempe les cubes de pain rassis.

Astuce : pain de la veille, il tient mieux sur la fourchette.$d$),
  ($n$Galette Jambon Œuf$n$, $d$La galette complète bretonne. 10 min · facile.

1. Chauffe la galette dans une poêle beurrée.
2. Casse l'œuf au centre, étale le blanc.
3. Ajoute le jambon et le gruyère autour.
4. Quand le blanc est pris, replie les bords en carré.$d$),
  ($n$Gnocchis au four tomate-mozza$n$, $d$Gnocchis gratinés en un plat, viral. 25 min · facile.

1. Mets les gnocchis crus dans un plat avec la tomate concassée, sel, poivre.
2. Mélange, couvre de mozzarella en morceaux.
3. 20 min à 200 °C.
4. Basilic frais au moment de servir.$d$),
  ($n$Gnocchis poêlés, crème & lardons$n$, $d$Gnocchis dorés à la poêle, sauce crème. 15 min · facile.

1. Dore les gnocchis directement à la poêle avec un peu de beurre, 5-6 min.
2. Ajoute les lardons, 3 min.
3. Verse la crème, laisse napper 1 min.
4. Parmesan et poivre.

Astuce : pas besoin de les cuire à l'eau avant.$d$),
  ($n$Gratin dauphinois$n$, $d$Pommes de terre fondantes à la crème. 1 h 15 · facile.

1. Épluche et coupe les pommes de terre en fines rondelles, sans les rincer.
2. Frotte le plat avec l'ail.
3. Couche les rondelles, sel, poivre, muscade entre chaque couche.
4. Mélange lait et crème, verse à hauteur, parsème de gruyère.
5. 1 h à 170 °C.$d$),
  ($n$Gratin de pâtes jambon-fromage$n$, $d$Le gratin familial, se garde 3 jours. 30 min · facile.

1. Cuis les pâtes un peu fermes.
2. Mélange avec le jambon en dés et la crème.
3. Verse dans un plat, couvre de gruyère.
4. 15 min à 200 °C, jusqu'à ce que ce soit gratiné.$d$),
  ($n$Gyozas maison$n$, $d$Raviolis japonais poêlés-vapeur, faits main. 1 h · élaboré.

1. Farce : porc haché, chou haché très fin, ail, sauce soja.
2. Une cuillère de farce au centre de chaque feuille, mouille le bord, plisse pour fermer.
3. Dore la base 2 min dans un peu d'huile.
4. Verse un fond d'eau, couvre, 6 min de vapeur.
5. Découvre pour faire recroustiller la base.

Astuce : sauce soja et vinaigre de riz pour tremper.$d$),
  ($n$Ha kao & riz$n$, $d$Ha kao surgelés et riz, en 15 min. 15 min · facile.

1. Cuis le riz.
2. Cuis les ha kao à la vapeur selon le paquet, environ 8 min.
3. Sers avec un trait de sauce soja.$d$),
  ($n$Hachis parmentier$n$, $d$Le classique bœuf et purée gratinée, se garde 3 jours. 50 min · facile.

1. Cuis les pommes de terre, écrase-les avec le lait chaud et le beurre.
2. Fais revenir le bœuf haché, sel, poivre.
3. Dans un plat : bœuf en fond, purée par-dessus, gruyère.
4. 20 min à 200 °C.$d$),
  ($n$Hot dog$n$, $d$Hot dog maison. 10 min · facile.

1. Pique les saucisses, fais-les chauffer 5 min dans l'eau frémissante.
2. Réchauffe les pains au four.
3. Glisse les saucisses, ajoute moutarde et ketchup.$d$),
  ($n$Hot honey chicken & riz$n$, $d$Poulet au miel pimenté, viral. 25 min · facile.

1. Cuis le riz.
2. Coupe le poulet en morceaux, dore-le 6-8 min.
3. Mélange miel, piment et ail écrasé, verse dans la poêle.
4. Laisse caraméliser 1 min en remuant, sers sur le riz.$d$),
  ($n$Katsu sando$n$, $d$Sandwich japonais au poulet pané, viral. 30 min · moyen.

1. Aplatis le poulet à l'épaisseur du pain.
2. Pane : farine, œuf battu, chapelure.
3. Dore 4 min par face dans l'huile.
4. Pain de mie, mayonnaise, poulet, mayonnaise, pain ; retire les croûtes et coupe en deux.$d$),
  ($n$Lasagnes bolognaise$n$, $d$Le grand classique, se garde 3 jours. 1 h 15 · moyen.

1. Bolognaise : bœuf haché revenu, puis la tomate, 15 min.
2. Béchamel : beurre, farine, puis le lait petit à petit.
3. Monte en couches : sauce, feuilles, béchamel ; recommence.
4. Finis par béchamel et gruyère.
5. 40 min à 180 °C.$d$),
  ($n$Lemon pasta$n$, $d$Pâtes crémeuses au citron, virales. 15 min · facile.

1. Cuis les pâtes, garde une louche d'eau de cuisson.
2. Fais fondre le beurre, ajoute la crème, le zeste et le jus du demi-citron.
3. Ajoute pâtes, parmesan et un peu d'eau de cuisson, mélange jusqu'à ce que ça nappe.
4. Poivre.$d$),
  ($n$Mac & cheese$n$, $d$Le gratin de pâtes au cheddar américain. 35 min · facile.

1. Cuis les pâtes un peu fermes.
2. Sauce : beurre, farine, puis le lait ; hors du feu, fonds-y le cheddar.
3. Mélange avec les pâtes, verse dans un plat, couvre de gruyère.
4. 15 min à 200 °C.$d$),
  ($n$Marry me chicken$n$, $d$Poulet crème, tomates séchées, parmesan, viral. 25 min · facile.

1. Dore le poulet 5 min par face, réserve.
2. Dans la même poêle : ail, tomates séchées, 1 min.
3. Ajoute la crème et le parmesan, laisse épaissir 3 min.
4. Remets le poulet dans la sauce, 5 min à feu doux.$d$),
  ($n$Merguez & semoule aux légumes$n$, $d$Merguez grillées et semoule, été. 25 min · facile.

1. Coupe poivron et courgette en dés, poêle-les 8 min.
2. Grille les merguez au barbecue ou à la poêle.
3. Semoule : même volume d'eau bouillante salée, couvre 5 min, égrène.
4. Mélange semoule et légumes, merguez par-dessus.$d$),
  ($n$Nouilles sautées au poulet$n$, $d$Wok express. 20 min · facile.

1. Cuis les nouilles, égoutte.
2. Saisis le poulet en lamelles à feu vif.
3. Ajoute oignon et poivron émincés, 3 min.
4. Ajoute nouilles et sauce soja, saute 2 min.$d$),
  ($n$Nouilles à la viande hachée$n$, $d$Nouilles sautées au bœuf. 20 min · facile.

1. Cuis les nouilles, égoutte.
2. Fais revenir l'oignon puis le bœuf haché.
3. Ajoute les nouilles et la sauce soja, saute 2 min à feu vif.$d$),
  ($n$Nuggets maison & frites$n$, $d$Nuggets panés maison. 35 min · moyen.

1. Lance les frites au four.
2. Coupe le poulet en morceaux.
3. Pane : farine, œuf battu, chapelure.
4. Dore 3 min par face à la poêle, ou 15 min au four à 200 °C.$d$),
  ($n$Oeufs au plat$n$, $d$Le dîner minute. 5 min · facile.

1. Fais fondre le beurre dans une poêle.
2. Casse les œufs, cuis à feu moyen jusqu'à ce que le blanc soit pris.
3. Sel, poivre. Avec du pain, ou ce qui traîne dans le frigo.$d$),
  ($n$Omelette jambon-fromage & salade$n$, $d$Omelette baveuse et salade verte. 10 min · facile.

1. Bats les œufs, sel, poivre.
2. Verse dans une poêle beurrée chaude, ramène les bords vers le centre.
3. Quand c'est encore baveux, ajoute jambon et gruyère, replie.
4. Sers avec la laitue en vinaigrette.$d$),
  ($n$One pot pasta tomate-chorizo$n$, $d$Tout cuit dans la même casserole. 20 min · facile.

1. Dans une casserole : pâtes crues, tomate concassée, chorizo, oignon émincé.
2. Couvre d'eau à hauteur, sel.
3. Cuis 10-12 min en remuant souvent, jusqu'à ce que l'eau soit absorbée.$d$),
  ($n$Onigiri thon-mayo$n$, $d$Boules de riz japonaises fourrées, viral. 30 min · moyen.

1. Cuis le riz (idéalement riz rond), laisse tiédir.
2. Mélange thon et mayonnaise.
3. Mains mouillées et salées : un peu de riz, un creux, la farce, referme en triangle.
4. Entoure d'une bande de nori.$d$),
  ($n$Panini jambon-mozza$n$, $d$Panini maison, grill ou poêle. 10 min · facile.

1. Ouvre le pain, garnis de jambon, mozzarella et tomate.
2. Presse dans un grill à panini, ou à la poêle sous une casserole lourde, 3 min par face.$d$),
  ($n$Parmentier de canard$n$, $d$Le hachis au confit de canard. 1 h · élaboré.

1. Réchauffe la cuisse confite, effiloche la chair sans la peau.
2. Fais revenir l'échalote dans un peu de graisse de canard, ajoute le canard.
3. Purée : pommes de terre écrasées avec lait chaud et beurre.
4. Canard en fond de plat, purée dessus.
5. 20 min à 200 °C.$d$),
  ($n$Patate douce farcie lardons-cheddar$n$, $d$La patate douce « cheesy », tendance. 1 h · facile.

1. Pique la patate douce, 45-50 min à 200 °C.
2. Dore les lardons.
3. Ouvre la patate, écrase un peu la chair avec le cream cheese.
4. Garnis de lardons et de cheddar, 5 min au four pour gratiner.$d$),
  ($n$Patate douce rotie, haricots, poisson$n$, $d$Assiette complète au four. 40 min · facile.

1. Coupe la patate douce en cubes, huile, sel, 30 min à 200 °C.
2. Ajoute le poisson pané sur la plaque pour les 15 dernières minutes.
3. Réchauffe les haricots verts.$d$),
  ($n$Paupiette au parmesan$n$, $d$Paupiette mijotée, sauce tomate-crème. 50 min · moyen.

1. Dore la paupiette sur toutes les faces.
2. Ajoute l'oignon, puis le vin blanc, laisse réduire.
3. Ajoute les tomates pelées, couvre, 30 min à feu doux.
4. Termine avec la crème et le parmesan.$d$),
  ($n$Petits pois carottes & jambon$n$, $d$Plat de placard en 10 min. 10 min · facile.

1. Réchauffe les petits pois carottes avec leur jus.
2. Sers avec la tranche de jambon et une noix de beurre.$d$),
  ($n$Pickle dip & crudités$n$, $d$Dip au cornichon, viral 2026. 10 min · facile.

1. Hache finement les cornichons.
2. Mélange avec le cream cheese et un peu de jus de cornichons.
3. Taille carotte et concombre en bâtonnets pour tremper.$d$),
  ($n$Pizza$n$, $d$Pizza surgelée. 15 min · facile.

1. Préchauffe le four selon le paquet.
2. Enfourne sur la grille, 12-15 min.

Astuce : une salade verte à côté, et c'est un vrai repas.$d$),
  ($n$Pizza maison$n$, $d$Pizza à garnir soi-même, conviviale. 25 min · facile.

1. Préchauffe le four à 250 °C.
2. Étale la pâte, tartine de tomate concassée salée.
3. Garnis de jambon, champignons émincés et mozzarella.
4. 10-12 min, jusqu'à ce que les bords dorent.$d$),
  ($n$Planche apéro dînatoire$n$, $d$Charcuterie, fromage, pain. 10 min · facile.

1. Tranche le saucisson, coupe le comté en bâtonnets.
2. Dispose jambon, saucisson, comté et cornichons sur une planche.
3. Baguette coupée à côté.$d$),
  ($n$Poke bowl au thon$n$, $d$Bol frais au thon. 20 min · facile.

1. Cuis le riz, laisse tiédir.
2. Égoutte le thon et le maïs, tranche concombre et avocat.
3. Dispose tout sur le riz.
4. Arrose de sauce soja.$d$),
  ($n$Pommes de terre farcies au reblochon$n$, $d$La tartiflette en version individuelle. 1 h 10 · moyen.

1. Cuis les pommes de terre entières 45 min au four à 200 °C, ou 20 min à l'eau.
2. Évide-les, mélange la chair avec les lardons dorés et la crème.
3. Remplis, pose une tranche de reblochon sur chacune.
4. 15 min à 200 °C.$d$),
  ($n$Pommes de terre sautées & jambon$n$, $d$Pommes de terre dorées à la poêle. 30 min · facile.

1. Coupe les pommes de terre en cubes.
2. Dore-les 20-25 min à la poêle dans de l'huile, en remuant de temps en temps.
3. Sel, poivre, sers avec le jambon.

Astuce : précuire 5 min à l'eau les rend plus fondantes.$d$),
  ($n$Porc à la crème & pâtes$n$, $d$Porc en sauce crème. 25 min · facile.

1. Coupe le porc en lamelles, saisis-les.
2. Ajoute la crème, laisse réduire 3 min.
3. Cuis les pâtes, sers avec la sauce.$d$),
  ($n$Porc à la crème, champignons et riz$n$, $d$Porc crème-champignons. 25 min · facile.

1. Cuis le riz.
2. Saisis le porc en lamelles.
3. Ajoute les champignons égouttés, puis la crème, laisse réduire 3 min.
4. Sers sur le riz.$d$),
  ($n$Poulet & pommes de terre$n$, $d$Le duo simple. 40 min · facile.

1. Coupe les pommes de terre en quartiers, huile, sel, 30 min à 200 °C.
2. Dore le poulet à la poêle 6-8 min par face, ou ajoute-le sur la plaque.$d$),
  ($n$Poulet basquaise$n$, $d$Poulet, poivrons et tomate, se garde 3 jours. 1 h · facile.

1. Dore les cuisses de poulet, réserve.
2. Fais revenir oignon et poivron en lanières.
3. Ajoute la tomate concassée et le poulet, couvre, 40 min à feu doux.
4. Sers avec le riz.$d$),
  ($n$Poulet crème-moutarde & riz$n$, $d$Le poulet sauce moutarde. 25 min · facile.

1. Cuis le riz.
2. Dore le poulet en morceaux.
3. Ajoute la crème et la moutarde, 3 min à feu doux.
4. Sers sur le riz.$d$),
  ($n$Poulet rôti & pommes de terre$n$, $d$Cuisses rôties sur lit de pommes de terre. 1 h · facile.

1. Coupe les pommes de terre en quartiers, mets-les dans un plat avec l'ail en chemise.
2. Pose les cuisses par-dessus, huile, sel, poivre, thym.
3. 50 min à 200 °C, arrose de jus à mi-cuisson.$d$),
  ($n$Purée & saucisses$n$, $d$Le réconfort express. 30 min · facile.

1. Cuis les pommes de terre 20 min à l'eau salée.
2. Écrase avec le lait chaud et le beurre.
3. Dore les saucisses à la poêle.$d$),
  ($n$Pâtes alla vodka$n$, $d$Pâtes sauce tomate crémeuse, virales. 20 min · facile.

1. Fais revenir l'oignon, ajoute le concentré de tomate, 2 min.
2. Déglace à la vodka, laisse évaporer 1 min.
3. Ajoute la crème, puis les pâtes et le parmesan, avec un peu d'eau de cuisson.

Astuce : l'alcool s'évapore, il ne reste que le goût.$d$),
  ($n$Pâtes au chorizo$n$, $d$Pâtes crème-chorizo. 15 min · facile.

1. Cuis les pâtes.
2. Fais revenir oignon et chorizo en dés.
3. Ajoute la crème, mélange avec les pâtes.$d$),
  ($n$Pâtes au saumon fumé & crème$n$, $d$Pâtes crème et saumon fumé. 15 min · facile.

1. Cuis les pâtes.
2. Chauffe la crème doucement, poivre.
3. Hors du feu, ajoute le saumon en lanières et les pâtes.

Astuce : ne fais pas cuire le saumon, il devient sec.$d$),
  ($n$Pâtes beurre-parmesan$n$, $d$Le plat de placard par excellence. 12 min · facile.

1. Cuis les pâtes, garde un peu d'eau de cuisson.
2. Mélange avec le beurre, le parmesan et un peu d'eau de cuisson.
3. Poivre.$d$),
  ($n$Pâtes bolognaise$n$, $d$Le classique. 35 min · facile.

1. Fais revenir l'oignon et la carotte hachés.
2. Ajoute le bœuf, puis la tomate concassée, sel, poivre.
3. Laisse mijoter 20 min.
4. Sers sur les pâtes.$d$),
  ($n$Pâtes carbonara classique$n$, $d$La vraie carbonara, sans crème. 15 min · moyen.

1. Dore les lardons à sec.
2. Bats l'œuf avec le parmesan et beaucoup de poivre.
3. Cuis les pâtes, garde un peu d'eau de cuisson.
4. Hors du feu, mélange pâtes, lardons, œuf et un peu d'eau.

Astuce : jamais sur le feu avec l'œuf, sinon omelette.$d$),
  ($n$Pâtes carbonara à la crème$n$, $d$La version française. 15 min · facile.

1. Dore les lardons.
2. Ajoute la crème, réchauffe.
3. Mélange avec les pâtes et le parmesan.$d$),
  ($n$Pâtes crème & champignons$n$, $d$Pâtes crème-champignons, végétariennes. 20 min · facile.

1. Fais revenir les champignons émincés et l'ail.
2. Ajoute la crème, 3 min.
3. Mélange avec les pâtes.$d$),
  ($n$Pâtes gorgonzola & noix$n$, $d$Sauce au bleu fondant. 15 min · facile.

1. Fais fondre le gorgonzola dans la crème à feu doux.
2. Mélange avec les pâtes.
3. Parsème de noix concassées.$d$),
  ($n$Quesadillas au poulet et fromage$n$, $d$Tortillas grillées fourrées. 20 min · facile.

1. Poêle le poulet en lamelles avec le poivron.
2. Sur une demi-tortilla : poulet, poivron, tomate, cheddar ; replie.
3. Dore 2 min par face à la poêle.$d$),
  ($n$Quiche au thon$n$, $d$Quiche au thon. 50 min · facile.

1. Étale la pâte brisée dans un moule, pique le fond.
2. Répartis le thon émietté.
3. Bats œuf et crème, sel, poivre, verse.
4. Gruyère par-dessus, 35 min à 180 °C.$d$),
  ($n$Quiche courgette-chèvre$n$, $d$Quiche végétarienne. 50 min · facile.

1. Étale la pâte brisée dans un moule, pique le fond.
2. Coupe la courgette en fines rondelles, fais-la revenir 5 min.
3. Répartis courgette et rondelles de chèvre.
4. Bats œuf et crème, sel, poivre, verse.
5. 35 min à 180 °C.$d$),
  ($n$Quiche jambon-fromage$n$, $d$La quiche du quotidien. 50 min · facile.

1. Étale la pâte brisée dans un moule, pique le fond.
2. Répartis le jambon en dés.
3. Bats œuf et crème, sel, poivre, muscade, verse.
4. Gruyère par-dessus, 35 min à 180 °C.$d$),
  ($n$Quiche lorraine$n$, $d$La quiche d'origine. 50 min · facile.

1. Étale la pâte brisée dans un moule, pique le fond.
2. Dore les lardons, répartis-les.
3. Bats œuf et crème, poivre, muscade, verse.
4. Gruyère par-dessus, 35 min à 180 °C.$d$),
  ($n$Quiche lorraine & riz$n$, $d$Quiche lorraine accompagnée de riz. 50 min · facile.

1. Étale la pâte brisée dans un moule, pique le fond.
2. Dore les lardons, répartis-les.
3. Bats œuf et crème, poivre, muscade, verse ; gruyère par-dessus.
4. 35 min à 180 °C ; cuis le riz pendant ce temps.$d$),
  ($n$Quiche poireaux-lardons$n$, $d$La flamiche simplifiée. 55 min · facile.

1. Émince le poireau, fais-le fondre 10 min dans un peu de beurre.
2. Dore les lardons.
3. Étale la pâte, répartis poireau et lardons.
4. Bats œuf et crème, sel, poivre, verse.
5. 35 min à 180 °C.$d$),
  ($n$Raclette$n$, $d$Le dîner convivial d'hiver. 30 min · facile.

1. Cuis les pommes de terre en robe des champs 20-25 min.
2. Allume l'appareil, dispose charcuterie et cornichons.
3. Chacun fait fondre son fromage dans son poêlon et nappe ses pommes de terre.$d$),
  ($n$Ramen crémeux$n$, $d$Ramen instantané crémeux, viral. 10 min · facile.

1. Cuis les nouilles dans un peu d'eau, sans le sachet d'assaisonnement si tu préfères.
2. Dans un bol : ail écrasé, cream cheese, sauce soja, l'assaisonnement.
3. Ajoute les nouilles et un peu d'eau de cuisson, mélange jusqu'à ce que ce soit crémeux.
4. Œuf au plat ou mollet par-dessus.$d$),
  ($n$Ratatouille riz$n$, $d$Ratatouille et riz. 50 min · facile.

1. Coupe aubergine, courgette, poivron et tomate en dés.
2. Fais revenir l'aubergine d'abord, puis les autres légumes.
3. Couvre, 30 min à feu doux, sel, poivre, herbes.
4. Sers avec le riz.

Astuce : encore meilleure le lendemain, froide ou chaude.$d$),
  ($n$Risotto champignons-parmesan$n$, $d$Risotto crémeux. 35 min · élaboré.

1. Prépare le bouillon chaud avec le cube.
2. Fais revenir l'oignon dans le beurre, ajoute le riz, nacre-le 2 min.
3. Déglace au vin blanc.
4. Ajoute le bouillon louche par louche, en remuant, 18 min.
5. Ajoute les champignons poêlés à part, puis le parmesan et une noix de beurre hors du feu.$d$),
  ($n$Riz cantonais$n$, $d$Riz sauté au jambon et à l'œuf. 20 min · facile.

1. Utilise du riz cuit, idéalement de la veille.
2. Fais revenir l'oignon, ajoute les petits pois.
3. Ajoute le riz et le jambon en dés, saute 3 min à feu vif.
4. Pousse le riz sur le côté, brouille l'œuf, mélange.$d$),
  ($n$Riz sauté au thon & œuf$n$, $d$Riz sauté express, parfait avec un reste de riz. 15 min · facile.

1. Fais revenir l'oignon.
2. Ajoute le riz cuit et le thon égoutté, saute 3 min à feu vif.
3. Pousse sur le côté, brouille l'œuf, mélange.
4. Sauce soja.$d$),
  ($n$Riz, œufs au plat & sauce soja$n$, $d$Le bol de placard. 15 min · facile.

1. Cuis le riz.
2. Cuis les œufs au plat, jaune coulant.
3. Œufs sur le riz, sauce soja et sésame.$d$),
  ($n$Salade César poulet$n$, $d$La César. 20 min · facile.

1. Poêle le poulet en lamelles.
2. Coupe la laitue.
3. Mélange laitue, sauce César, croûtons.
4. Poulet et copeaux de parmesan par-dessus.$d$),
  ($n$Salade de concombre virale & riz$n$, $d$Le concombre de « Logan », viral. 15 min · facile.

1. Tranche le concombre très fin, à la mandoline si tu en as une.
2. Sauce : sauce soja, vinaigre de riz, ail écrasé, sésame.
3. Mets tout dans une boîte, ferme et secoue.
4. Sers avec le riz.$d$),
  ($n$Salade de pâtes, jambon de pays & gruyère$n$, $d$Salade de pâtes froide. 20 min · facile.

1. Cuis les pâtes, rince-les à l'eau froide.
2. Ajoute tomates cerises coupées, gruyère en dés, jambon en lanières.
3. Huile d'olive, sel, poivre.$d$),
  ($n$Salade de riz thon-maïs-tomate$n$, $d$La salade de riz de l'été. 20 min · facile.

1. Cuis le riz, rince-le à l'eau froide.
2. Ajoute thon, maïs égoutté et tomate en dés.
3. Liaison mayonnaise, sel, poivre.$d$),
  ($n$Salade grecque$n$, $d$Salade grecque. 10 min · facile.

1. Coupe concombre et tomate en gros dés, l'oignon rouge en fines lamelles.
2. Ajoute les olives.
3. Pose la feta en bloc ou en dés par-dessus.
4. Huile d'olive, origan si tu en as.$d$),
  ($n$Salade melon, jambon de pays & feta$n$, $d$Salade sucrée-salée d'été. 10 min · facile.

1. Coupe le melon en cubes.
2. Ajoute la feta en dés et le jambon en lanières.
3. Filet d'huile d'olive, poivre.$d$),
  ($n$Salade niçoise$n$, $d$La niçoise. 25 min · facile.

1. Cuis l'œuf dur 10 min et les pommes de terre 15 min.
2. Laitue au fond, puis tomate, haricots verts, pommes de terre.
3. Ajoute thon, olives et l'œuf en quartiers.
4. Huile d'olive, sel, poivre.$d$),
  ($n$Salade piémontaise$n$, $d$Salade de pommes de terre au jambon. 25 min · facile.

1. Cuis les pommes de terre 15 min et l'œuf dur 10 min.
2. Coupe pommes de terre, jambon, tomate, cornichons et œuf en dés.
3. Mélange avec la mayonnaise.$d$),
  ($n$Salade pommes de terre, œuf & cornichons$n$, $d$Salade de pommes de terre. 25 min · facile.

1. Cuis les pommes de terre 15 min et l'œuf dur 10 min.
2. Coupe en dés avec les cornichons.
3. Mélange avec la mayonnaise.$d$),
  ($n$Salade tomate-mozzarella-basilic$n$, $d$La caprese. 5 min · facile.

1. Tranche tomates et mozzarella.
2. Alterne-les, ajoute le basilic.
3. Huile d'olive, sel, poivre.$d$),
  ($n$Saucisses & purée de pois cassés$n$, $d$Purée de pois cassés et saucisses. 1 h · facile.

1. Cuis les pois cassés 45 min avec carotte et oignon dans l'eau non salée.
2. Mixe en purée, sale.
3. Dore les saucisses à la poêle.$d$),
  ($n$Semoule saucisse$n$, $d$Semoule et saucisses, rapide. 15 min · facile.

1. Dore les saucisses à la poêle.
2. Semoule : même volume d'eau bouillante salée, couvre 5 min, égrène avec du beurre.$d$),
  ($n$Smash burger$n$, $d$Burger au steak écrasé, viral. 15 min · facile.

1. Forme une boule de bœuf haché.
2. Dans une poêle très chaude, écrase-la fine avec une spatule, sel.
3. 2 min, retourne, cheddar dessus, 1 min.
4. Pain toasté, sauce, steak, oignon, cornichons.$d$),
  ($n$Smash burger tacos$n$, $d$Le smash burger écrasé directement sur la tortilla, viral. 15 min · facile.

1. Étale une fine couche de bœuf haché sur chaque tortilla.
2. Pose côté viande dans la poêle chaude, 2-3 min.
3. Retourne, cheddar, 1 min.
4. Garnis de cornichons et sauce burger, plie comme un tacos.$d$),
  ($n$Soirée crêpes salées$n$, $d$Crêpes à garnir à table. 45 min · facile.

1. Pâte : farine, œuf, puis le lait petit à petit, une pincée de sel ; 30 min de repos.
2. Cuis les crêpes dans une poêle beurrée.
3. Garnis de jambon et de gruyère, replie, laisse fondre.$d$),
  ($n$Soupe$n$, $d$Soupe avec les légumes qu'il y a à la maison. 30 min · facile.

1. Coupe les légumes du frigo en morceaux, avec une pomme de terre pour épaissir.
2. Couvre d'eau avec un bouillon cube.
3. 20-25 min à frémissement.
4. Mixe, rectifie le sel, une cuillère de crème si tu veux.$d$),
  ($n$Soupe à l'oignon gratinée$n$, $d$La soupe de bistrot. 1 h · élaboré.

1. Émince les oignons, fais-les fondre 25 min dans le beurre jusqu'à caramélisation.
2. Saupoudre de farine, déglace au vin blanc.
3. Ajoute le bouillon, 15 min à frémissement.
4. Verse dans un bol, pose une tranche de pain grillé, couvre de gruyère.
5. Gratine sous le gril 5 min.$d$),
  ($n$Steak haché & frites$n$, $d$Le soir sans effort. 25 min · facile.

1. Lance les frites au four selon le paquet.
2. Cuis le steak à la poêle, 2-3 min par face.$d$),
  ($n$Taboulé maison au poulet$n$, $d$Taboulé frais et poulet. 25 min · facile.

1. Semoule : même volume d'eau froide, laisse gonfler 15 min.
2. Coupe tomate et concombre en petits dés, cisèle la menthe.
3. Mélange avec citron, huile d'olive, sel.
4. Poêle le poulet en lamelles, sers dessus.$d$),
  ($n$Tacos français$n$, $d$Le tacos lyonnais, frites et sauce fromagère dans la tortilla. 25 min · facile.

1. Lance les frites au four.
2. Sauce fromagère : chauffe la crème, fonds-y le gruyère.
3. Cuis le steak, coupe-le en morceaux.
4. Tortilla : viande, frites, cheddar, sauce ; plie en rectangle.
5. Dore 2 min par face à la poêle.$d$),
  ($n$Tartare de bœuf & frites$n$, $d$Le tartare de brasserie. 20 min · facile.

1. Lance les frites au four.
2. Hache finement échalote et cornichons.
3. Mélange la viande avec le jaune d'œuf, la moutarde, l'échalote, les cornichons, sel, poivre.
4. Sers bien froid avec les frites.

Astuce : viande achetée le jour même, et garde-la au frais jusqu'au dernier moment.$d$),
  ($n$Tarte chorizo-poivron$n$, $d$Tarte espagnole. 50 min · facile.

1. Étale la pâte feuilletée dans un moule.
2. Fais revenir le poivron en lanières 5 min.
3. Répartis poivron et chorizo en rondelles.
4. Bats œuf et crème, verse.
5. 30 min à 180 °C.$d$),
  ($n$Tarte chèvre, miel & oignons, salade$n$, $d$Tarte sucrée-salée et salade. 45 min · facile.

1. Fais fondre les oignons émincés 15 min dans un peu de beurre.
2. Étale la pâte feuilletée, répartis les oignons.
3. Pose les rondelles de chèvre, filet de miel.
4. 25 min à 200 °C.
5. Sers avec la salade.$d$),
  ($n$Tarte flambée$n$, $d$Tarte fine alsacienne, crème, lardons et oignons. 25 min · facile.

1. Préchauffe le four à 240 °C, étale la pâte sur la plaque.
2. Émince l'oignon, mélange la crème avec sel et poivre.
3. Étale la crème, puis l'oignon et les lardons crus.
4. 10-12 min au four, jusqu'à ce que les bords dorent.

Astuce : pâte très fine et four très chaud, c'est ce qui la rend croustillante.$d$),
  ($n$Tarte tartiflette$n$, $d$La tartiflette en tarte. 1 h · moyen.

1. Cuis les pommes de terre en rondelles 10 min à l'eau.
2. Fais revenir oignon et lardons.
3. Étale la pâte, répartis pommes de terre, lardons, oignon, crème.
4. Couvre de reblochon en tranches.
5. 30 min à 200 °C.$d$),
  ($n$Tarte tomate-moutarde$n$, $d$La tarte à la moutarde. 45 min · facile.

1. Étale la pâte feuilletée, tartine de moutarde.
2. Parsème de gruyère.
3. Dispose les tomates en rondelles, huile d'olive, sel, poivre.
4. 30 min à 200 °C.$d$),
  ($n$Tartiflette$n$, $d$La savoyarde. 50 min · facile.

1. Cuis les pommes de terre 15 min, coupe-les en rondelles.
2. Fais revenir oignon et lardons.
3. Dans un plat : pommes de terre, lardons, oignon, crème.
4. Couvre de reblochon coupé en deux dans l'épaisseur, croûte vers le haut.
5. 25 min à 200 °C.$d$),
  ($n$Tomates farcies et riz$n$, $d$Tomates farcies au four. 1 h · moyen.

1. Coupe le chapeau des tomates, évide-les, sale l'intérieur et retourne-les 10 min.
2. Remplis de farce, remets le chapeau.
3. 45 min à 180 °C.
4. Cuis le riz ; ajoute-le dans le plat 15 min avant la fin pour qu'il prenne le jus.$d$),
  ($n$Tortilla pliée jambon-mozza-avocat$n$, $d$La tortilla pliée en 4, viral. 10 min · facile.

1. Fais une entaille du centre jusqu'au bord de la tortilla.
2. Garnis chaque quart : jambon, mozzarella, avocat, et encore mozzarella.
3. Replie quart sur quart en triangle.
4. Dore 2 min par face à la poêle.$d$),
  ($n$Velouté potiron & croûtons$n$, $d$Velouté d'automne. 35 min · facile.

1. Coupe potiron et pomme de terre en cubes.
2. Couvre d'eau avec le bouillon cube, 25 min.
3. Mixe avec la crème, sel, poivre.
4. Croûtons au moment de servir.$d$),
  ($n$Welsh$n$, $d$Le welsh du Nord, cheddar fondu à la bière. 35 min · élaboré.

1. Lance les frites au four.
2. Pain grillé tartiné de moutarde, jambon dessus, dans un plat individuel.
3. Fais fondre le cheddar dans la bière à feu doux, en remuant, jusqu'à ce que ce soit lisse.
4. Nappe le pain, 10 min sous le gril.
5. Œuf au plat par-dessus.$d$),
  ($n$Wrap poulet César$n$, $d$La César en wrap. 15 min · facile.

1. Poêle le poulet en lamelles.
2. Tortilla : laitue, poulet, sauce César, parmesan.
3. Roule serré, coupe en deux.$d$),
  ($n$Wrap thon, avocat & cream cheese$n$, $d$Wrap frais, sans cuisson. 10 min · facile.

1. Tartine les tortillas de cream cheese.
2. Ajoute thon égoutté, avocat en lamelles, laitue.
3. Roule serré, coupe en deux.$d$),
  ($n$poisson riz$n$, $d$Poisson et riz. 25 min · facile.

1. Cuis le riz.
2. Cuis le poisson à la poêle ou au four selon le paquet.
3. Filet de citron ou de sauce soja.$d$),
  ($n$Œuf mayo & poireaux vinaigrette$n$, $d$Les entrées de bistrot en plat léger. 25 min · facile.

1. Cuis le poireau 15 min à l'eau salée, égoutte bien.
2. Cuis les œufs 9 min, refroidis, écale, coupe en deux.
3. Vinaigrette moutardée sur les poireaux.
4. Mayonnaise généreuse sur les œufs, pain à côté.$d$),
  ($n$Œufs cocotte jambon-crème$n$, $d$Œufs au four en ramequin. 20 min · facile.

1. Dans un ramequin beurré : jambon en dés et crème.
2. Casse les œufs dessus, gruyère, sel, poivre.
3. 10-12 min à 180 °C au bain-marie, le jaune doit rester coulant.
4. Mouillettes de baguette.$d$)
) AS v(name, description)
WHERE m.name = v.name AND m.user_id IS NULL AND (m.description IS NULL OR m.description = '');

COMMIT;
