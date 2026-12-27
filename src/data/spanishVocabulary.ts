// Keys are permanent catalog numbers, independent of row order or profile IDs.
// The label is also the sentence word unless a shorter form is given.
type Translation = [label: string, phrase?: string, word?: string];
export const spanishVocabulary: Record<number, Translation> = {
  // Home and fast phrases
  0: ['Comida'], 1: ['Emociones'], 2: ['Jugar'], 3: ['Social'], 4: ['Cuerpo'],
  5: ['Escuela'], 6: ['Dormir'], 7: ['Animales'], 8: ['Lugares'], 9: ['Ropa'],
  10: ['Rutinas'], 11: ['Transporte'], 12: ['Tecnología'], 13: ['Naturaleza'],
  14: ['Sí'], 15: ['No'], 16: ['Por favor'], 17: ['Gracias'], 18: ['Duele', 'Me duele'],
  19: ['Ayuda', 'Necesito ayuda'], 20: ['Para'], 21: ['Más', 'Más, por favor'],
  22: ['Hola', '¡Hola!'], 23: ['Espera'],
  1222: ['Colores y formas'],
  24: ['Ayuda', 'Necesito ayuda'], 25: ['Espera'], 26: ['Mira', 'Mírame'],
  27: ['Terminé', 'Ya terminé'], 28: ['Más', 'Más, por favor'], 29: ['Para'],
  30: ['Descanso', 'Necesito un descanso'], 31: ['Por favor'], 32: ['Gracias'],
  33: ['Duele', 'Me duele'], 34: ['Baño', 'Necesito ir al baño'], 35: ['Abrazo', 'Quiero un abrazo'],

  // Core words and communication repair
  36: ['Yo'], 37: ['Tú'], 38: ['Él'], 39: ['Ella'], 40: ['Nosotros'], 41: ['Ellos'],
  42: ['Mi'], 43: ['Eso'], 44: ['Esto'], 45: ['Lo'], 46: ['Quiero'], 47: ['Ir'],
  48: ['Conseguir'], 49: ['Hacer'], 50: ['Poner'], 51: ['Ver'], 52: ['Me gusta'],
  53: ['Comer'], 54: ['Beber'], 55: ['Jugar'], 56: ['Leer'], 57: ['Decir'],
  58: ['Escuchar'], 59: ['Correr'], 60: ['Compartir'], 61: ['Puedo'], 62: ['Pensar'],
  63: ['Saber'], 64: ['Necesito'], 65: ['Siento'], 66: ['Girar'], 67: ['Abrir'],
  68: ['Cerrar'], 69: ['Dar'], 70: ['Tomar'], 71: ['Bien'], 72: ['Mal'], 73: ['Grande'],
  74: ['Pequeño'], 75: ['Más'], 76: ['Listo'], 77: ['No'], 78: ['Arriba'], 79: ['Abajo'],
  80: ['Dentro'], 81: ['Fuera'], 82: ['Encendido'], 83: ['Apagado'], 84: ['Otra vez'],
  85: ['Aquí'], 86: ['Allí'],
  87: ['Repite', 'Repítelo, por favor'], 88: ['No entiendo'], 89: ['Frustración', 'Siento frustración'],
  90: ['Descanso', 'Necesito un descanso'], 91: ['Pensando', 'Estoy pensando'],
  92: ['Más despacio', 'Más despacio, por favor'], 93: ['Todavía no', 'Aún no estoy listo'],
  94: ['Error', 'Eso está mal'], 95: ['Más alto', '¿Puedes hablar más alto?'],
  96: ['Mucho ruido', 'Hay demasiado ruido'], 97: ['Otra vez', 'Déjame intentarlo otra vez'],
  98: ['Molestia', 'Me siento mal'],

  // Feelings
  99: ['Feliz', 'Estoy feliz'], 100: ['Triste', 'Estoy triste'], 101: ['Enojo', 'Siento enojo'],
  102: ['Miedo', 'Tengo miedo'], 103: ['Cansancio', 'Siento cansancio'], 104: ['Malestar', 'Me siento mal'],
  105: ['Aburrimiento', 'Me aburro'], 106: ['Amor', 'Te quiero'], 107: ['Frustración', 'Siento frustración'],
  108: ['Bien', 'Me siento bien'], 109: ['Preocupación', 'Algo me preocupa'],
  110: ['Emoción', 'Siento mucha emoción'], 111: ['Nervios', 'Tengo nervios'],
  112: ['Calma', 'Estoy en calma'], 113: ['Confusión', 'Siento confusión'],
  114: ['Sorpresa', 'Me sorprende'], 115: ['Orgullo', 'Siento orgullo'],
  116: ['Soledad', 'Siento soledad'], 117: ['Vergüenza', 'Tengo vergüenza'],
  118: ['Me dolió', 'Me hirieron los sentimientos'], 119: ['Timidez', 'Me da timidez'],
  120: ['Bromas', 'Tengo ganas de hacer bromas'], 121: ['Gratitud', 'Siento gratitud'],
  122: ['Decepción', 'Siento decepción'],

  // Food and drinks
  123: ['Estadounidense'], 124: ['Mexicana y latina'], 125: ['Comida sureña'], 126: ['Asia oriental'],
  127: ['Asia del sur'], 128: ['Oriente Medio'], 129: ['Africana'], 130: ['Caribeña'],
  131: ['Europea'], 132: ['Bebidas'], 133: ['Meriendas'], 134: ['Postres'], 135: ['Frutas'],
  136: ['Verduras'], 137: ['Agua', 'Agua, por favor'], 138: ['Leche', 'Leche, por favor'],
  139: ['Jugo'], 140: ['Refresco'], 141: ['Leche con chocolate', 'Quiero leche con chocolate'],
  142: ['Limonada', 'Quiero limonada'], 143: ['Licuado', 'Quiero un licuado'],
  144: ['Chocolate caliente', 'Quiero chocolate caliente'], 145: ['Malteada', 'Quiero una malteada'],
  146: ['Ponche de frutas', 'Quiero ponche de frutas'], 147: ['Té helado', 'Quiero té helado'],

  // Social
  530: ['Familia'], 531: ['Comunidad'], 532: ['Preguntas'], 533: ['Saludos'], 534: ['Frases sociales'],
  535: ['Amigo', 'Juega conmigo'], 536: ['Docente'], 537: ['Hablar', 'Quiero hablar'],
  538: ['Déjame en paz', 'Déjame en paz, por favor'], 539: ['Ven aquí'], 540: ['Vete', 'Vete, por favor'],
  541: ['Buen trabajo', '¡Buen trabajo!'], 542: ['Compartir', 'Comparte, por favor'],
  543: ['Turnos', 'Vamos a turnarnos'], 544: ['Choca esos cinco', '¡Choca esos cinco!'],
  545: ['Choca el puño', '¡Choca el puño!'], 546: ['Lo siento'], 547: ['Disculpa'],
  548: ['De nada'], 549: ['No sé'], 550: ['Mírame'], 551: ['Mira esto'],
  552: ['Qué gracioso', '¡Qué gracioso!'], 553: ['No es justo'], 554: ['Necesito espacio'],
  555: ['Espera tu turno'],

  // Body, hygiene and medical
  671: ['Higiene'], 672: ['Atención médica'], 673: ['Partes del cuerpo'], 674: ['Salud'],
  675: ['Baño', 'Necesito ir al baño'], 676: ['Malestar', 'Me siento mal'], 677: ['Lesión', 'Me lastimé'],
  678: ['Sueño', 'Tengo sueño'], 679: ['Calor', 'Tengo calor'], 680: ['Frío', 'Tengo frío'],
  681: ['Lavar manos', 'Lavarme las manos'], 682: ['Cepillar dientes', 'Cepillarme los dientes'],
  683: ['Cambiar ropa', 'Cambiarme de ropa'], 684: ['Hambre', 'Tengo hambre'], 685: ['Sed', 'Tengo sed'],
  686: ['Lavar manos', 'Lavarme las manos'], 687: ['Cepillar dientes', 'Cepillarme los dientes'],
  688: ['Baño', 'Darme un baño'], 689: ['Ducha', 'Ducharme'], 690: ['Crema', 'Ponerme crema'],
  691: ['Lavar cara', 'Lavarme la cara'], 692: ['Cabello', 'Cepillarme el cabello'],
  693: ['Pañuelo', 'Necesito un pañuelo'], 694: ['Cambiar ropa', 'Cambiarme de ropa'],
  695: ['Curita', 'Necesito una curita'], 696: ['Uñas', 'Cortarme las uñas'], 697: ['Sonar nariz', 'Sonarme la nariz'],
  698: ['Médico', 'Necesito ver al médico'], 699: ['Medicina', 'Necesito mi medicina'],
  700: ['Fiebre', 'Tengo fiebre'], 701: ['Curita', 'Necesito una curita'], 702: ['Resfriado', 'Tengo un resfriado'],
  703: ['Vomitar', 'Creo que voy a vomitar'], 704: ['Mareo', 'Siento mareo'],
  705: ['Dolor de hueso', 'Me duele un hueso'], 706: ['Revisión', 'Tengo una revisión médica'],
  707: ['Inyección', 'Me da miedo la inyección'], 708: ['Falta de aire', 'Me cuesta respirar'],
  709: ['Alergia', 'Tengo una reacción alérgica'], 710: ['Convulsión', 'Estoy teniendo una convulsión'],
  711: ['Inhalador', 'Necesito mi inhalador'], 712: ['Silla de ruedas', 'Mi silla de ruedas'],
  713: ['Gafas', 'Mis gafas'], 714: ['Audífono', 'Mi audífono'], 715: ['Sonda de alimentación', 'Mi sonda de alimentación'],
  716: ['Oxígeno', 'Necesito oxígeno'],

  // Body parts and health
  717: ['Cabeza'], 718: ['Ojos'], 719: ['Orejas'], 720: ['Nariz'], 721: ['Boca'], 722: ['Dientes'],
  723: ['Lengua'], 724: ['Pecho'], 725: ['Barriga'], 726: ['Brazo'], 727: ['Mano'], 728: ['Dedos'],
  729: ['Pierna'], 730: ['Pie'], 731: ['Dedos del pie'], 732: ['Espalda'], 733: ['Corazón'],
  734: ['Cerebro'], 735: ['Pulmones'], 736: ['Cabello'], 737: ['Huesos'], 738: ['Sangre'],
  739: ['Barbilla'], 740: ['Cuello'], 741: ['Codo'], 742: ['Rodilla'], 743: ['Pene'], 744: ['Vagina'],
  745: ['Trasero'], 746: ['Dolor de trasero', 'Me duele el trasero'], 747: ['Partes íntimas'],
  748: ['Dolor íntimo', 'Me duelen las partes íntimas'],
  749: ['Fiebre', 'Tengo fiebre'], 750: ['Resfriado', 'Tengo un resfriado'],
  751: ['Vomitar', 'Creo que voy a vomitar'], 752: ['Dolor de cabeza', 'Me duele la cabeza'],
  753: ['Dolor de estómago', 'Me duele el estómago'], 754: ['Mareo', 'Siento mareo'],
  755: ['Falta de aire', 'Me cuesta respirar'], 756: ['Curita', 'Necesito una curita'],
  757: ['Medicina', 'Necesito mi medicina'], 758: ['Médico', 'Necesito ver al médico'],
  759: ['Revisión', 'Tengo una revisión médica'], 760: ['Inyección', 'Me da miedo la inyección'],
  761: ['Lesión', 'Me lastimé'], 762: ['Dolor de hueso', 'Me duele un hueso'],
  763: ['Estornudo', 'Necesito estornudar'], 764: ['Tos', 'Tengo tos'], 765: ['Sangrado', 'Estoy sangrando'],
  766: ['Cansancio', 'Siento cansancio'], 767: ['Mucho calor', 'Tengo mucho calor'],
  768: ['Mucho frío', 'Tengo mucho frío'], 769: ['Hambre', 'Tengo hambre'], 770: ['Sed', 'Tengo sed'],
  771: ['Dolor de muela', 'Me duele una muela'], 772: ['Dolor de oído', 'Me duele el oído'],
  773: ['Dolor de ojos', 'Me duelen los ojos'], 774: ['Dolor de garganta', 'Me duele la garganta'],
  775: ['Goteo nasal', 'Me gotea la nariz'], 776: ['Dolor de cabeza', 'Me duele la cabeza'],
  777: ['Dolor de oído', 'Me duele el oído'], 778: ['Dolor de muela', 'Me duele una muela'],
  779: ['Sarpullido', 'Tengo un sarpullido'], 780: ['Picazón', 'Me pica'], 781: ['Náuseas', 'Tengo náuseas'],
};

const starters = ['Yo', 'Quiero', 'Necesito', 'No', 'Me gusta', 'Tengo', 'Puedo', 'Vamos', 'Más', 'Ayuda'];
const next: Record<string, string[]> = {
  yo: ['quiero', 'necesito', 'tengo', 'puedo', 'voy', 'siento'],
  quiero: ['agua', 'más', 'comer', 'beber', 'jugar', 'ir', 'un abrazo', 'descansar'],
  necesito: ['ayuda', 'agua', 'un descanso', 'ir al baño', 'espacio', 'mi medicina'],
  tengo: ['hambre', 'sed', 'sueño', 'frío', 'calor', 'miedo', 'fiebre'],
  no: ['quiero', 'puedo', 'me gusta', 'sé', 'entiendo', 'más'],
  puedo: ['ir', 'ver', 'jugar', 'comer', 'leer', 'abrir'],
  ir: ['al baño', 'a casa', 'a la escuela', 'al parque'],
  ayuda: ['por favor', 'ahora', 'con esto'],
  más: ['agua', 'tiempo', 'comida', 'por favor'],
  'me gusta': ['jugar', 'leer', 'esto', 'correr', 'comer'],
};

export function spanishPredictions(previous: string | null): string[] {
  const key = previous?.trim().toLowerCase();
  return key && Object.hasOwn(next, key) ? next[key] : starters;
}
