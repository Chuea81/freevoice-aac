// Keep translations paired and speak each phrase in its own language,
// even on a device whose interface uses a different fallback language.
export const topics = ['everyday', 'plans', 'work', 'space', 'saved'] as const;
export type Topic = typeof topics[number];
export const phrases = {
  everyday: [
    ['sun', 'How was your day?', '¿Cómo te fue hoy?'],
    ['glass', 'Would you like a glass of water?', '¿Quieres un vaso de agua?'],
    ['chat', 'Tell me more about that.', 'Cuéntame más sobre eso.'],
    ['mug', 'Can I get you a coffee?', '¿Te preparo un café?'],
    ['heart', 'It’s good to see you.', 'Me alegra verte.'],
    ['clock', 'Give me a moment to type.', 'Dame un momento para escribir.'],
  ],
  plans: [
    ['calendar', 'Are you free this weekend?', '¿Tienes tiempo este fin de semana?'],
    ['mug', 'Want to grab lunch?', '¿Vamos a almorzar?'],
    ['clock', 'What time should we meet?', '¿A qué hora nos vemos?'],
    ['chat', 'Can you text me the address?', '¿Me mandas la dirección por mensaje?'],
    ['coin', 'I’ll pay my share.', 'Voy a pagar mi parte.'],
    ['sun', 'Let’s go for a walk.', 'Vamos a dar un paseo.'],
  ],
  work: [
    ['chat', 'I have something to add.', 'Quiero añadir algo.'],
    ['note', 'Could you put that in writing?', '¿Puedes darme eso por escrito?'],
    ['calendar', 'When do you need this by?', '¿Para cuándo necesitas esto?'],
    ['clock', 'I need a little more time.', 'Necesito un poco más de tiempo.'],
    ['mug', 'I’m taking a break.', 'Voy a tomar un descanso.'],
    ['note', 'I’ll follow up by email.', 'Te escribiré por correo electrónico.'],
  ],
  space: [
    ['chat', 'Please speak directly to me.', 'Por favor, habla directamente conmigo.'],
    ['clock', 'Please wait until I’m finished.', 'Por favor, espera a que termine.'],
    ['pause', 'I need some quiet.', 'Necesito un poco de silencio.'],
    ['hand', 'Please don’t touch me.', 'Por favor, no me toques.'],
    ['heart', 'I’d like some company.', 'Me gustaría tener compañía.'],
    ['hand', 'No, I don’t want that.', 'No, no quiero eso.'],
  ],
} as const;

export const scripts = [
  ['I’m using a device to speak. Please give me time to type.', 'Uso un dispositivo para hablar. Por favor, dame tiempo para escribir.'],
  ['Please stay on the line. I’m still here.', 'Por favor, no cuelgues. Sigo aquí.'],
  ['Could you repeat that more slowly?', '¿Puedes repetirlo más despacio?'],
  ['Can you send me the details in a text message?', '¿Puedes enviarme los detalles por mensaje de texto?'],
];

export const phoneTools = [
  ['iPhone · Live Speech', 'iPhone · Voz en vivo', 'https://support.apple.com/en-us/105018'],
  ['Pixel · Live Caption', 'Pixel · Subtitulado instantáneo', 'https://support.google.com/accessibility/answer/9350862'],
  ['Galaxy · Text call', 'Galaxy · Llamada de texto', 'https://www.samsung.com/us/support/answer/ANS10003690/'],
];
