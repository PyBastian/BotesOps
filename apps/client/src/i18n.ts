export type Language = "en" | "es";

const STORAGE_KEY = "tidefire:language";

const spanish: Record<string, string> = {
  "Reconnecting…": "Reconectando…",
  "Could not connect to the game server.":
    "No se pudo conectar con el servidor del juego.",
  "Connection closed.": "Conexión cerrada.",
  "Gameplay renderer failed": "Falló el renderizado del juego",
  "The ship is ready, but the gameplay scene could not start.":
    "El barco está listo, pero la escena de juego no pudo iniciarse.",
  "Room not found. Check the six-character code.":
    "No se encontró la sala. Revisa el código de seis caracteres.",
  "That room is full.": "Esa sala está llena.",
  "The game server is unavailable. Try again shortly.":
    "El servidor del juego no está disponible. Inténtalo de nuevo en unos minutos.",
  "Could not connect. Please try again.":
    "No se pudo conectar. Inténtalo de nuevo.",
  "Enter a display name.": "Escribe un nombre de capitán.",
  "Display name must be at least 2 characters.":
    "El nombre debe tener al menos 2 caracteres.",
  "Display name must be 20 characters or fewer.":
    "El nombre debe tener 20 caracteres o menos.",
  "Display name cannot contain control characters.":
    "El nombre no puede contener caracteres de control.",
  "Enter a room code.": "Escribe un código de sala.",
  "Room code must be six valid characters.":
    "El código de sala debe tener seis caracteres válidos.",
  "Valparaíso · cursed naval arena": "Valparaíso · arena naval maldita",
  "Rust, black water, and bad decisions":
    "Óxido, agua negra y malas decisiones",
  "Captain name": "Nombre del capitán",
  Captain: "Capitán",
  "Room code": "Código de sala",
  "ROOM CODE": "CÓDIGO DE SALA",
  sea: "mar",
  wind: "viento",
  throttle: "acelerar",
  steer: "girar",
  "aim & fire": "apuntar y disparar",
  "Left thumb: sail + steer · Right thumb: aim, charge, release":
    "Pulgar izquierdo: vela y giro · Pulgar derecho: apuntar, cargar y soltar",
  "Connecting…": "Conectando…",
  "Create Private Arena": "Crear arena privada",
  "Join Arena": "Unirse a la arena",
  "Quick Sail": "Zarpar al tiro",
  "Create Custom Match": "Crear partida a la pinta",
  "Custom Match": "Partida a la pinta",
  "Join Room": "Entrar con código",
  "New patrol": "Nueva patrulla",
  "Join by room code": "Unirse con código de sala",
  "Sea conditions": "Condiciones del mar",
  Wind: "Viento",
  "Map size in metres": "Tamaño del mapa en metros",
  "Main menu": "Menú principal",
  "How to Play": "Cómo jugar",
  Settings: "Ajustes",
  "Credits & Licenses": "Créditos y licencias",
  "Captain’s Workshop": "Taller del capitán",
  "Captain menu": "Menú del capitán",
  Play: "Jugar",
  "Tune the working parts. Leave the trinkets ashore.":
    "Ajusta las piezas importantes. Deja los adornos en tierra.",
  "Master volume": "Volumen principal",
  "Effects volume": "Volumen de efectos",
  "Minimap opacity": "Opacidad del minimapa",
  "Minimap orientation": "Orientación del minimapa",
  "Heading up": "Rumbo arriba",
  "North up": "Norte arriba",
  "Reduced motion": "Movimiento reducido",
  "High-contrast instruments": "Instrumentos de alto contraste",
  "Touch deck": "Panel táctil",
  "Standard control layout": "Distribución estándar",
  "Left-handed control layout": "Distribución para zurdos",
  "Control layout": "Distribución de controles",
  "Control scale": "Escala de controles",
  "Control opacity": "Opacidad de controles",
  "Aim sensitivity": "Sensibilidad de apuntado",
  "Touch haptics": "Vibración táctil",
  "Request landscape fullscreen": "Solicitar pantalla completa horizontal",
  "Save and close": "Guardar y cerrar",
  Language: "Idioma",
  Español: "Español",
  English: "English",
  "Return to chart": "Volver al mapa",
  "Raise and lower sails with Q and E. Use W/S to row, A/D to steer, and hold the primary mouse button to charge the cannon. Read the wind instrument, keep clear of islands, and use the tactical chart to track the arena.":
    "Sube y baja las velas con Q y E. Usa W/S para remar, A/D para girar y mantén pulsado el botón principal del ratón para cargar el cañón. Observa el instrumento de viento, evita las islas y usa el mapa táctico para seguir la arena.",
  "A Pique uses selected CC0 and OFL assets. Runtime provenance and modifications are documented in THIRD_PARTY_ASSETS.md.":
    "A Pique usa recursos seleccionados CC0 y OFL. La procedencia y las modificaciones están documentadas en THIRD_PARTY_ASSETS.md.",
  "Private room · {room}": "Sala privada · {room}",
  "Ready room": "Sala de preparación",
  "Check your loadout, then enter the arena when you are ready.":
    "Revisa tu equipamiento y entra en la arena cuando estés listo.",
  "Leave room": "Salir de la sala",
  "Room settings": "Ajustes de la sala",
  "{size}m arena": "Arena de {size} m",
  "{wind} wind · {sea}% sea · {islands} islands":
    "Viento {wind} · mar {sea}% · {islands} islas",
  "Captain {name}": "Capitán {name}",
  "Enter Arena": "Entrar en la arena",
  "The server adjusted one or more unavailable selections.":
    "El servidor ajustó una o más selecciones no disponibles.",
  "{count} captain connected": "{count} capitán conectado",
  "{count} captains connected": "{count} capitanes conectados",
  "You · ready": "Tú · listo",
  Connected: "Conectado",
  "SAIL · Q / E": "VELA · Q / E",
  "R · recover": "R · recuperar",
  "Targets 0 · Water 0 · Islands 0": "Objetivos 0 · Agua 0 · Islas 0",
  "CANNON CHARGE": "CARGA DEL CAÑÓN",
  HULL: "CASCO",
  FURLED: "RECOGIDA",
  HALF: "MEDIA",
  FULL: "COMPLETA",
  "Copy invite": "Copiar invitación",
  "✓ Invite copied": "✓ Invitación copiada",
  "Copy failed": "Error al copiar",
  Leave: "Salir",
  "● Connected": "● Conectado",
  "Click sea to aim": "Haz clic en el mar para apuntar",
  Sea: "Mar",
  ROW: "REMAR",
  SAIL: "VELA",
  DRIFT: "DERIVA",
  gust: "ráfaga",
  drive: "impulso",
  Cannon: "Cañón",
  VALID: "VÁLIDO",
  INVALID: "NO VÁLIDO",
  OBSTRUCTED: "OBSTRUIDO",
  AIMING: "APUNTANDO",
  "GOOD WIND": "VIENTO FAVORABLE",
  HEADWIND: "VIENTO DE FRENTE",
  CROSSWIND: "VIENTO CRUZADO",
  RELOADING: "RECARGANDO",
  BORDER: "LÍMITE",
  "hold click to charge": "mantén el clic para cargar",
  "CANNON OVERHEATED · CHARGE LOST": "CAÑÓN RECALENTADO · CARGA PERDIDA",
  "Sail furled": "Vela recogida",
  "Half sail": "Media vela",
  "Full sail": "Vela desplegada",
  "SPEED BOOST": "IMPULSO DE VELOCIDAD",
  "RAPID FIRE": "FUEGO RÁPIDO",
  "DOUBLE DAMAGE": "DAÑO DOBLE",
  "HEALTH BOOST": "SALUD EXTRA",
  "MAX AMMO": "MUNICIÓN AL MÁXIMO",
  "INSTA-KILL": "MATANZA INSTANTÁNEA",
  "Active power-ups": "Potenciadores activos",
  INSTANT: "INSTANTÁNEO",
  "×1.5 SAILING SPEED": "×1,5 VELOCIDAD DE NAVEGACIÓN",
  "×2 FIRE RATE": "×2 CADENCIA DE FUEGO",
  "×1.8 CANNON DAMAGE": "×1,8 DAÑO DE CAÑÓN",
  "+35 HULL · INSTANT": "+35 CASCO · INSTANTÁNEO",
  "CANNON READY · INSTANT": "CAÑÓN LISTO · INSTANTÁNEO",
  "LETHAL CANNON SHOTS": "DISPAROS DE CAÑÓN LETALES",
  "{count} captain": "{count} capitán",
  "{count} captains": "{count} capitanes",
  "Targets {targets} · Water {water} · Islands {islands}":
    "Objetivos {targets} · Agua {water} · Islas {islands}",
  "Que no te lleve la corriente.": "Que no te lleve la corriente.",
  "Match {round} begins in {remaining}":
    "La partida {round} comienza en {remaining}",
  Victory: "Victoria",
  "{name} wins": "Gana {name}",
  "Enemy captain": "Capitán enemigo",
  "Drawn waters": "Empate en aguas",
  "The arena is quiet. Ready to sail again?":
    "La arena está tranquila. ¿Listo para navegar de nuevo?",
  "You sent everyone to the bottom.": "Mandaste a todos al fondo.",
  "You went under.": "Te fuiste a pique.",
  "Nobody came out looking good.": "Nadie quedó bien parado.",
  "Another round, or did the sea teach you enough?":
    "¿Otra vuelta o el mar ya te enseñó suficiente?",
  "Rematch requested · {votes}": "Revancha solicitada · {votes}",
  "Request rematch · {votes}": "Solicitar revancha · {votes}",
  "The arena could not be rendered": "No se pudo renderizar la arena",
  "Gameplay renderer": "Renderizador del juego",
  "Retry arena": "Reintentar arena",
  "Return to menu": "Volver al menú",
  "Checking whether the hull still floats": "Viendo si el casco todavía flota",
  "Calling the cursed current": "Llamando a la corriente maldita",
  "Tightening wet ropes": "Apretando cabos mojados",
  "Loading the cannon badly": "Cargando el cañón a la mala",
  "Pretending this was a good idea": "Fingiendo que esto fue buena idea",
  "Loading what keeps the boat afloat": "Cargando lo que mantiene esto a flote",
  "One asset failed — using a safe visual fallback":
    "Un recurso falló; usando una alternativa visual segura",
  "The cursed waters are slow to answer — still loading":
    "Las aguas malditas tardan en responder; sigue cargando",
  "Straight into the cursed current": "De cabeza a la corriente maldita",
  "Connection interrupted — reconnecting…":
    "Hasta el internet se fue a pique. Reconectando…",
  "Tactical minimap": "Minimapa táctico",
  "Performance status": "Estado del rendimiento",
  "FPS -- · FRAME -- ms · RTT --": "FPS -- · CUADRO -- ms · RTT --",
  "Tactical chart showing boats, islands, targets, wind, cannon arc, and arena boundary":
    "Mapa táctico con barcos, islas, objetivos, viento, alcance del cañón y límite de la arena",
  "Zoom out": "Alejar",
  "Zoom in": "Acercar",
  "Toggle north-up or heading-up": "Alternar norte arriba o rumbo arriba",
  "Toggle player-centered or full-arena chart":
    "Alternar mapa centrado en el jugador o de toda la arena",
  "Expand tactical chart": "Ampliar mapa táctico",
  Hull: "Casco",
  Sail: "Vela",
  Rigging: "Jarcia",
  Weapon: "Arma",
  Preview: "Vista previa",
  "Workshop category": "Categoría del taller",
  "saturation and value": "saturación y valor",
  hue: "tono",
  "hexadecimal value": "valor hexadecimal",
  presets: "preajustes",
  "Wood, deck, and the craft itself.": "Madera, cubierta y el barco.",
  "Hull wood tint": "Tono de la madera del casco",
  "Deck wood tint": "Tono de la madera de la cubierta",
  Boat: "Barco",
  "Balanced Skiff": "Bote equilibrado",
  "Deck Cannon": "Cañón de cubierta",
  "Deck cannon": "Cañón de cubierta",
  Normal: "Normal",
  Calm: "Tranquilo",
  Rough: "Agitado",
  Chaotic: "Caótico",
  Storm: "Tormenta",
  Speed: "Velocidad",
  Handling: "Maniobrabilidad",
  Explosive: "Explosiva",
  Walnut: "Nogal",
  Mahogany: "Caoba",
  "Dark Oak": "Roble oscuro",
  "Honey Oak": "Roble miel",
  "Charred Oak": "Roble carbonizado",
  "Weathered Oak": "Roble envejecido",
  "Royal Walnut": "Nogal real",
  Redwood: "Secuoya",
  White: "Blanco",
  Black: "Negro",
  Steel: "Acero",
  Sand: "Arena",
  "Dark Navy": "Azul marino oscuro",
  Brass: "Latón",
  Solid: "Sólido",
  "Central Stripe": "Franja central",
  "Double Stripe": "Doble franja",
  "Split Hull": "Casco dividido",
  "Warning Stripe": "Franja de advertencia",
  "Simple Camouflage": "Camuflaje simple",
  None: "Ninguno",
  Anchor: "Ancla",
  Wave: "Ola",
  Skull: "Calavera",
  Compass: "Brújula",
  Shark: "Tiburón",
  Lightning: "Relámpago",
  Shield: "Escudo",
  "Dark Iron": "Hierro oscuro",
  "Weathered Steel": "Acero envejecido",
  "Painted Navy": "Azul marino pintado",
  "Painted Red": "Rojo pintado",
  "Industrial Yellow": "Amarillo industrial",
  "Black Metal": "Metal negro",
  "Bone Ivory": "Marfil hueso",
  "Ash Grey": "Gris ceniza",
  "Storm Blue": "Azul tormenta",
  "Muted Crimson": "Carmesí apagado",
  "Dark Green": "Verde oscuro",
  "Weathered Black": "Negro envejecido",
  Plain: "Lisa",
  "Vertical Stripe": "Franja vertical",
  "Split Cloth": "Tela dividida",
  "Faded Chevron": "Chevron descolorido",
  "Weathered Border": "Borde envejecido",
  "Dark Geometric Mark": "Marca geométrica oscura",
  Eye: "Ojo",
  Kraken: "Kraken",
  "Broken Compass": "Brújula rota",
  Moon: "Luna",
  Harpoon: "Arpón",
  Natural: "Natural",
  Tarred: "Alquitranada",
  Crimson: "Carmesí",
  "Cloth color, deployment, and full-cloth art.":
    "Color, despliegue y arte de la vela completa.",
  "Sail base tint": "Tono base de la vela",
  "Custom sail uploads are disabled for this server.":
    "Las subidas de velas personalizadas están desactivadas en este servidor.",
  "Keep ropes readable against sail and sky.":
    "Mantén las cuerdas visibles contra la vela y el cielo.",
  "Rope color": "Color de las cuerdas",
  "Cannon finish and combat loadout.":
    "Acabado del cañón y equipamiento de combate.",
  "Cannon finish tint": "Tono del acabado del cañón",
  "Surface finish": "Acabado de superficie",
  Ammunition: "Munición",
  Standard: "Estándar",
  STANDARD: "ESTÁNDAR",
  EXPLOSIVE: "EXPLOSIVA",
  "Test the working sail in representative conditions.":
    "Prueba la vela en condiciones representativas.",
  "Sail deployment": "Despliegue de la vela",
  "Sea state": "Estado del mar",
  "Wind strength": "Intensidad del viento",
  "Wind angle": "Ángulo del viento",
  Lighting: "Iluminación",
  "Auto-rotate camera": "Rotar cámara automáticamente",
  "Reset camera": "Restablecer cámara",
  "Reset boat": "Restablecer barco",
  "Stop sailing": "Detener navegación",
  Readout: "Lecturas",
  Furled: "Recogida",
  Half: "Media",
  Full: "Completa",
  "Sailing demo": "Demostración de navegación",
  Save: "Guardar",
  Randomize: "Aleatorizar",
  Day: "Día",
  Sunset: "Atardecer",
  Moonlight: "Luz de luna",
  Headwind: "Viento de frente",
  Crosswind: "Viento cruzado",
  Tailwind: "Viento a favor",
  Cover: "Cubrir",
  Contain: "Contener",
  Stretch: "Estirar",
  "Center crop": "Recorte centrado",
  ARENA: "ARENA",
  NORTH: "NORTE",
  HEADING: "RUMBO",
  "Preview updated": "Vista previa actualizada",
  Saved: "Guardado",
  "Defaults restored": "Valores predeterminados restaurados",
  Randomized: "Aleatorizado",
  Hue: "Tono",
  Color: "Color",
  "Color wheel": "rueda de color",
  Intensity: "Intensidad",
  intensity: "intensidad",
  Hex: "Hex",
  "Use #RRGGBB.": "Usa #RRGGBB.",
  Copy: "Copiar",
  Paste: "Pegar",
  Reset: "Restablecer",
  "Clear custom": "Borrar personalizado",
  "Pick from screen": "Elegir de la pantalla",
  "Copied.": "Copiado.",
  "Clipboard access is unavailable.": "El portapapeles no está disponible.",
  "Clipboard does not contain a valid hex color.":
    "El portapapeles no contiene un color hexadecimal válido.",
  "Custom Sail Image": "Imagen de vela personalizada",
  "PNG, JPEG, or WebP · processed locally before upload":
    "PNG, JPEG o WebP · procesada localmente antes de subirla",
  "Choose a custom sail image": "Elegir una imagen de vela personalizada",
  "Drop a sail image or choose a file":
    "Suelta una imagen de vela o elige un archivo",
  "Drop image here or choose file": "Suelta la imagen aquí o elige un archivo",
  "Custom sail crop preview": "Vista previa del recorte de la vela",
  Fit: "Ajuste",
  Scale: "Escala",
  "Horizontal position": "Posición horizontal",
  "Vertical position": "Posición vertical",
  Rotation: "Rotación",
  Opacity: "Opacidad",
  "Mirror horizontally": "Reflejar horizontalmente",
  "Mirror vertically": "Reflejar verticalmente",
  "Preserve image colors": "Conservar colores de la imagen",
  "Image tint": "Tono de imagen",
  Replace: "Reemplazar",
  Remove: "Eliminar",
  "Reset adjustments": "Restablecer ajustes",
  "Processing image…": "Procesando imagen…",
  "This server does not allow that image format.":
    "Este servidor no permite ese formato de imagen.",
  "Uploading sanitized image…": "Subiendo imagen depurada…",
  "Custom sail uploaded.": "Vela personalizada subida.",
  "Image upload failed.": "Falló la subida de la imagen.",
  "Custom sail removed.": "Vela personalizada eliminada.",
  "Image adjustments reset.": "Ajustes de imagen restablecidos.",
  "Choose a PNG, JPEG, or WebP image.": "Elige una imagen PNG, JPEG o WebP.",
  "The file contents do not match its image type.":
    "El contenido del archivo no coincide con su tipo de imagen.",
  "Image could not be encoded.": "No se pudo codificar la imagen.",
  "Virtual movement joystick": "Joystick virtual de movimiento",
  "Aim and charge cannon; release to fire":
    "Apunta y carga el cañón; suelta para disparar",
  "SAIL / STEER": "VELA / GIRO",
  "AIM · HOLD / RELEASE": "APUNTAR · MANTENER / SOLTAR",
  "Sail −": "Vela −",
  "Sail +": "Vela +",
  Std: "Estándar",
  Blast: "Explosiva",
  Precision: "Precisión",
  "Zoom −": "Alejar −",
  "Zoom +": "Acercar +",
  Recover: "Recuperar",
  READY: "LISTO",
  Menu: "Menú",
  "Open match menu": "Abrir menú de partida",
  "Captain’s menu": "Menú del capitán",
  "The arena keeps sailing while this menu is open.":
    "La arena sigue navegando mientras este menú está abierto.",
  Resume: "Reanudar",
  "Standard controls": "Controles estándar",
  "Left-handed controls": "Controles para zurdos",
  Haptics: "Vibración",
  "High contrast": "Alto contraste",
  "Reset mobile controls": "Restablecer controles móviles",
  "Retry fullscreen / landscape": "Reintentar pantalla completa horizontal",
  "Copy invite link": "Copiar enlace de invitación",
  "Invite copied": "Invitación copiada",
  "Copy unavailable": "No se puede copiar",
  "Leave arena": "Salir de la arena",
  "Rotate device": "Gira el dispositivo",
  "A Pique is designed for landscape play. Rotate your phone before the sea does it for you.":
    "A Pique se juega en horizontal. Gira el teléfono antes que el mar te lo gire.",
  "ROTATE DEVICE TO SAIL": "GIRA EL DISPOSITIVO PARA NAVEGAR",
};

let current: Language = readLanguage();
if (typeof document !== "undefined") document.documentElement.lang = current;

export function getLanguage(): Language {
  return current;
}

export function setLanguage(language: Language) {
  current = language === "en" ? "en" : "es";
  if (typeof document !== "undefined") document.documentElement.lang = current;
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    // A private browsing context may reject storage without affecting the UI.
  }
}

export function t(
  source: string,
  values: Record<string, string | number> = {},
) {
  const translated = current === "es" ? (spanish[source] ?? source) : source;
  return translated.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? `{${key}}`),
  );
}

export function languageSelect() {
  const select = document.createElement("select");
  for (const [value, label] of [
    ["es", "Español"],
    ["en", "English"],
  ] as const) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  }
  select.value = current;
  select.onchange = () => {
    setLanguage(select.value as Language);
    location.reload();
  };
  return select;
}

function readLanguage(): Language {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}
