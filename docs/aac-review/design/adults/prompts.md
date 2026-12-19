# Three adult portrait studies

These original fictional people are Sprint 18 A1 design samples. The built-in OpenAI image generation tool produced one transparent PNG for each portrait in each style. The outputs in [Simple](simple/) and [Detailed](detail/) retain the generated transparency. The Simple portraits were approved for use in the app. Detailed remains a comparison only.

## Detailed

Each image used the following shared prompt and the corresponding subject line. The detailed versions were generated from text.

```text
Use case: stylized-concept. Create a single finished square portrait illustration for the adult avatar set in FreeVoice AAC. Original fictional adult, front-facing and calmly looking straight at viewer, small warm closed-mouth smile. This is an adult identity portrait and should feel appealing and respectful to an adult using a communication app. Head and top of shoulders only, centered in square, top of hair 6% down with ALL hair visible, eyes at 46% from top and chin at 77%, neck and shoulders below, bottom edge of shirt to bottom of image. A large face and uncluttered silhouette legible at 40 pixels with critical features inside an inscribed circle. Genuine transparent background. Clean editorial character illustration with soft-edged vector shapes, warm two-tone shadows and restrained soft highlights, minimal fine tone-on-tone contour lines. Rich but natural warm skin tones, strong expressive eyebrows, clear distinct almond-shaped adult eyes with deep brown irises, tiny white catchlights and visible whites, distinct adult nose and mouth, mature jawline and neck. Simple sculpted locks of hair. Contemporary, approachable, polished, lively 2D digital illustration. Keep forms bold enough for a tiny icon. Avoid baby proportions, giant cartoon eyes, rosy cheek circles, chibi, excessive texture, hard black outlines, 3D, photorealism, anime, glamour or exaggerated expressions. No objects in background, no frame, no circle, no text, no letters, no logos, no cast shadow or glow, no sticker border, no other people.
```

### [Ren](detail/ren.png)

```text
Subject: Young adult, around age 29, androgynous presentation, East Asian features, light warm golden skin, refined defined cheekbones and jaw, swept short black hair parted off-center, a graceful wave brushed back on top and neatly tapered sides showing the ears, a tiny simple silver stud earring, deep teal crewneck sweatshirt. Quietly confident and self-possessed, reads clearly as a grown adult.
```

### [Marcus](detail/marcus.png)

```text
Subject: A middle-aged Black man, about 49 years old, rich deep brown skin, broad face, beautifully defined tightly coiled short black hair with salt and pepper highlights at the slightly receding temples, a tidy, close-cropped short boxed beard and mustache lightly flecked with silver. Subtle smile lines, easygoing and welcoming. No glasses. Solid rich burnt orange open-collar shirt.
```

### [Elena](detail/elena.png)

```text
Subject: Older woman, about 70 years old, with medium golden tan complexion, softly angular face and warm brown eyes, distinct but gentle laugh lines. Silvery white wavy side-parted bob tucked behind one ear, strong shape and cool grey shadows. Modern dark plum softly squared eyeglasses with clear lenses, visible eyes and no glare. A simple violet V-neck blouse. Warm, thoughtful and dignified.
```

## Simple

The three separate style edits paired each corresponding Detailed portrait with existing FreeVoice illustrations [char_001](../../../../public/characters/preview/char_001.webp) and [char_005](../../../../public/characters/preview/char_005.webp) as style references, in that order. The following prompt was used for [Ren](simple/ren.png), [Marcus](simple/marcus.png) and [Elena](simple/elena.png).

```text
Use case: style-transfer. Create ONE square transparent PNG adult identity portrait for FreeVoice AAC. Input 1 is the adult portrait to redraw. Preserve their exact adult identity, age, hairstyle, complexion, clothing color and neckline, accessories, warm quiet closed-mouth smile, straight-on gaze, position, square framing and centered shoulders. Inputs 2 and 3 are the existing FreeVoice style references ONLY. Borrow their simple visual language, never the age or proportions of the children. Do not add anyone else. Redraw image 1 as the distinctly stylized, very simplified 2D editorial cartoon that belongs in the same app as references 2 and 3. Deliberately graphic and minimal: bold flat silhouettes, a little warm two-tone shading, sparing tapered curves, large solid shapes of hair with only a few broad softly colored highlights, simple solid shaped eyebrows, slightly larger open almond shaped eyes with round brown irises, eye whites, one bright white catchlight in each eye, simple small nose, a single curve defining smile, subtle hints of age as appropriate. Adult jaw, neck and facial proportions with slightly more expressive eyes and broad friendly shapes. Ensure a distinctive instantly readable face at 40px. No photo realism, painted modelling, texture, fine hair strands, pores, busy lines, baby facial proportions, blush circles, 3D or black outlines. No text, no frame, no background elements, no edging, no shadows on background. Actual transparent background. Only the adult from image 1.
```

The review used 40 CSS pixels for the small portrait examples.

## Approved artwork

Mike approved Simple for all three people on 18 December 2026. The [24 expressions per person](expressions.png) use the approved Simple portrait as the sole reference image for each corresponding sheet. The built-in OpenAI image generation tool created the twelve original transparent sprite sheets. Each prompt replaces `{person}` with the matching description and `{expressions}` with one of the four sequences below.

- [Ren](simple/ren.png) used `Ren, androgynous young adult, light warm tan skin, swept black hair, tiny silver studs, teal crew neck`. [Sheet 1](sprites/ren-1.png) · [Sheet 2](sprites/ren-2.png) · [Sheet 3](sprites/ren-3.png) · [Sheet 4](sprites/ren-4.png)
- [Marcus](simple/marcus.png) used `Marcus, middle-aged Black man, deep warm brown skin, short black curls with silver temples, salt-and-pepper beard and moustache, orange collared shirt`. [Sheet 1](sprites/marcus-1.png) · [Sheet 2](sprites/marcus-2.png) · [Sheet 3](sprites/marcus-3.png) · [Sheet 4](sprites/marcus-4.png)
- [Elena](simple/elena.png) used `Elena, older adult woman, warm tan skin, soft silver wavy hair, plum framed glasses always present, purple V neck blouse`. [Sheet 1](sprites/elena-1.png) · [Sheet 2](sprites/elena-2.png) · [Sheet 3](sprites/elena-3.png) · [Sheet 4](sprites/elena-4.png)

```text
Create ONE landscape 3:2 game sprite sheet with EXACTLY 6 separate head-and-shoulders busts of the SAME illustrated adult in the reference. Three equal columns by two equal rows of square transparent cells, no borders or lines. Same person six times: {person}. Match the reference's adult age and proportions, skin tone, hairstyle, outfit, soft two-tone flat illustration style exactly in every cell. Preserve their identity. Draw the six DIFFERENT expressions below as instantly legible small AAC pictures. Large face, expressive and respectful. Isolate every bust with a generous TRANSPARENT gap on all four sides of EACH bust. Entire hair, hands and shoulder silhouette fit inside cell, leave space between rows. Centers at 1/6, 1/2, 5/6 of width and 1/4 and 3/4 of height. No overlaps. No text, numbers, labels, logos, panels, frames or background of any kind. No sticker outlines, glow or shadows. True alpha. {expressions}
```

### Sheet 1

```text
TOP ROW from left to right: 1 happy, big toothy smile and open joyful eyes. 2 sad, both eyebrows raised near the nose, one visible blue tear and a frown. 3 angry, strong V brows glaring forward and tightly closed scowling mouth. BOTTOM ROW left to right: 4 scared, eyes wide, brows fearfully raised, mouth open and drawn sideways and shoulders raised. 5 tired, sleepy half-closed eyes, yawning with hand at mouth. 6 sick, feverish flushed cheeks, thermometer in corner of mouth, pained eyes.
```

### Sheet 2

```text
TOP ROW left to right: 1 bored, head propped on palm, half-lidded eyes looking to the side. 2 love, affectionate smile hugging a large red heart against chest. 3 frustrated, both eyes squeezed shut, teeth clenched, hands at temples. BOTTOM ROW left to right: 4 good, smile and one clear thumbs-up hand. 5 worried, concerned eyebrows, downturned mouth, hand at chin, looking sideways. 6 excited, delighted wide open grin, bright wide eyes, both hands raised in celebratory fists.
```

### Sheet 3

```text
TOP ROW left to right: 1 nervous, a blue sweat drop on forehead, tense eyebrows and biting lip, one hand up near chin. 2 calm, closed relaxed eyes, level head with peaceful soft smile. 3 confused, brows at very different heights, mouth crooked, hand scratching head. BOTTOM ROW left to right: 4 surprised, very wide eyes, high arched brows and small round O-shaped open mouth. 5 proud, chin lifted, confident smile, hands on hips with chest out, small gold medal on blue ribbon around neck. 6 lonely, turned a little to side, looking wistfully away, hunched shoulders, arms hugging self.
```

### Sheet 4

```text
TOP ROW left to right: 1 embarrassed, red cheeks and awkward grimace, palm partially hiding one eye. 2 hurt feelings, distressed face with a tear, holding a broken red heart split down the middle. 3 shy, bashful slight smile looking down to one side, raised shoulder, fingers touching cheek. BOTTOM ROW left to right: 4 silly, playful wink with tongue sticking out. 5 grateful, warm smile with two hands crossed over heart. 6 disappointed, bowed head looking down, eyes closed, very downturned mouth and slumped shoulders, empty hands.
```

[Build the app assets](../../../../scripts/build-adult-avatars.mjs) with `node scripts/build-adult-avatars.mjs`. The script packages the portraits in [preview](../../../../public/characters/preview/), small offline copies in [Avatar](../../../../src/components/Avatar/) and the six cells from each sheet in the expression folders for [Ren](../../../../public/characters/symbols/char_028/emotions/), [Marcus](../../../../public/characters/symbols/char_029/emotions/) and [Elena](../../../../public/characters/symbols/char_030/emotions/). All are WebP files with alpha. The app displays the portraits. Changing the selected portrait leaves the vocabulary pictures unchanged.
