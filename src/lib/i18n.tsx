import React, { createContext, useContext } from 'react';
import { LanguageCode } from '../types/flightClub';

export interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  englishLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', englishLabel: 'English' },
  { code: 'es', nativeLabel: 'Español', englishLabel: 'Spanish' },
  { code: 'fr', nativeLabel: 'Français', englishLabel: 'French' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishLabel: 'Hindi' },
];

export interface LocalizedStrings {
  nav: {
    trips: string;
    search: string;
    alerts: string;
    profile: string;
    addTrip: string;
    backToTrips: string;
    claims: string;
    tips: string;
  };
  tracker: {
    label: string;
    checkedIn: string;
    boarding: string;
    inTheAir: string;
    landed: string;
  };
  calmMode: {
    badge: string;
    calmHeadlineDelayed: string;
    calmHeadlineCanceled: string;
    calmHeadlineDiverted: string;
    calmHeadlineMissed: string;
    stepFlightsTitle: string;
    stepFlightsDetail: string;
    stepNearbyTitle: string;
    stepNearbyDetail: string;
    stepHelpTitle: string;
    stepHelpDetail: string;
    seeMore: string;
    showLess: string;
  };
  slider: {
    title: string;
    subtitle: string;
    cheapest: string;
    balanced: string;
    calmest: string;
    calmScoreLabel: string;
    whyOptionButton: string;
    priceBreakdownButton: string;
    chooseFlightButton: string;
    chosenFlightLabel: string;
  };
  offline: {
    badge: string;
    banner: string;
    savedLatestBanner: string;
  };
  actions: {
    undo: string;
    close: string;
    tryAgain: string;
    save: string;
  };
  settings: {
    languageTitle: string;
    languageSubtitle: string;
  };
  search: {
    title: string;
    subtitle: string;
    flightLookupTitle: string;
    flightPlaceholder: string;
    checkStatusButton: string;
    savedTripsTitle: string;
    filterPlaceholder: string;
    noSavedMatches: string;
    openTrip: string;
    addThisFlight: string;
  };
  celebration: {
    rebookedTitle: string;
    savedTripTitle: string;
    savedSettingsTitle: string;
    savedReceiptTitle: string;
  };
}

const DICTIONARY: Record<LanguageCode, LocalizedStrings> = {
  en: {
    nav: {
      trips: 'Trips',
      search: 'Search',
      alerts: 'Alerts',
      profile: 'Profile',
      addTrip: 'Add a trip',
      backToTrips: 'Back to My trips',
      claims: 'Ask airline for money',
      tips: 'Helpful travel tips',
    },
    tracker: {
      label: 'Trip progress',
      checkedIn: 'Checked in',
      boarding: 'Boarding',
      inTheAir: 'In the air',
      landed: 'Landed',
    },
    calmMode: {
      badge: 'Calm step-by-step view',
      calmHeadlineDelayed: 'Take a breath. Here are your three clearest next steps.',
      calmHeadlineCanceled: 'Your flight was canceled. You are still protected. Pick one step below.',
      calmHeadlineDiverted: 'Your plane landed at another airport. Here is how to get home safely.',
      calmHeadlineMissed: 'You may miss your next flight. Pick one calm step below.',
      stepFlightsTitle: 'See other flights & plan',
      stepFlightsDetail: 'Compare calmer or cheaper flights and check money owed.',
      stepNearbyTitle: 'Find things to do nearby',
      stepNearbyDetail: 'Quiet seats, warm meals, or safe short outings while you wait.',
      stepHelpTitle: 'Ask for help',
      stepHelpDetail: 'Get plain answers or write a polite airline letter.',
      seeMore: 'See more details & tabs',
      showLess: 'Back to calm view',
    },
    slider: {
      title: 'Cheapest vs. calmest',
      subtitle: 'Slide left to save money, or right for fewer stops and easier connections.',
      cheapest: 'Cheapest',
      balanced: 'Balanced',
      calmest: 'Calmest',
      calmScoreLabel: 'Calm score',
      whyOptionButton: 'Why this option?',
      priceBreakdownButton: 'Price breakdown',
      chooseFlightButton: 'Save as my backup choice',
      chosenFlightLabel: 'Saved backup choice',
    },
    offline: {
      badge: 'Offline',
      banner: 'Offline — showing your last saved boarding details and plans.',
      savedLatestBanner: 'Offline copy saved — boarding details stay visible without internet.',
    },
    actions: {
      undo: 'Undo',
      close: 'Close',
      tryAgain: 'Try again',
      save: 'Save',
    },
    settings: {
      languageTitle: 'App language',
      languageSubtitle: 'Choose the language you feel most comfortable reading.',
    },
    search: {
      title: 'Search flights & trips',
      subtitle: 'Check live flight status by flight number, or quickly find one of your saved trips.',
      flightLookupTitle: 'Check any flight today',
      flightPlaceholder: 'Flight number (for example, BA177)',
      checkStatusButton: 'Check flight',
      savedTripsTitle: 'Find in your saved trips',
      filterPlaceholder: 'Type a city, airport code, or flight number...',
      noSavedMatches: 'No saved trips match what you typed.',
      openTrip: 'Open trip',
      addThisFlight: 'Save this flight to My trips',
    },
    celebration: {
      rebookedTitle: 'Backup flight saved to your plan',
      savedTripTitle: 'Trip saved',
      savedSettingsTitle: 'Preferences saved',
      savedReceiptTitle: 'Receipt saved to your trip',
    },
  },
  es: {
    nav: {
      trips: 'Viajes',
      search: 'Buscar',
      alerts: 'Alertas',
      profile: 'Perfil',
      addTrip: 'Agregar viaje',
      backToTrips: 'Volver a Mis viajes',
      claims: 'Pedir reembolso',
      tips: 'Consejos útiles',
    },
    tracker: {
      label: 'Estado del viaje',
      checkedIn: 'Registrado',
      boarding: 'Abordando',
      inTheAir: 'En el aire',
      landed: 'Aterrizó',
    },
    calmMode: {
      badge: 'Vista tranquila paso a paso',
      calmHeadlineDelayed: 'Respire tranquilo. Aquí tiene sus tres próximos pasos claros.',
      calmHeadlineCanceled: 'Su vuelo fue cancelado. Sigue protegido. Elija un paso abajo.',
      calmHeadlineDiverted: 'Su avión aterrizó en otro aeropuerto. Vea cómo continuar seguro.',
      calmHeadlineMissed: 'Podría perder su conexión. Elija una opción tranquila abajo.',
      stepFlightsTitle: 'Ver otros vuelos y plan',
      stepFlightsDetail: 'Compare vuelos más tranquilos o económicos y dinero a favor.',
      stepNearbyTitle: 'Qué hacer cerca',
      stepNearbyDetail: 'Asientos cómodos, comida o paseos cortos mientras espera.',
      stepHelpTitle: 'Pedir ayuda',
      stepHelpDetail: 'Respuestas sencillas o carta para la aerolínea.',
      seeMore: 'Ver más detalles y pestañas',
      showLess: 'Volver a vista tranquila',
    },
    slider: {
      title: 'Más barato vs. más tranquilo',
      subtitle: 'Deslice a la izquierda para ahorrar o a la derecha para menos escalas.',
      cheapest: 'Más barato',
      balanced: 'Equilibrado',
      calmest: 'Más tranquilo',
      calmScoreLabel: 'Nivel de calma',
      whyOptionButton: '¿Por qué esta opción?',
      priceBreakdownButton: 'Desglose de precios',
      chooseFlightButton: 'Guardar como respaldo',
      chosenFlightLabel: 'Opción guardada',
    },
    offline: {
      badge: 'Sin conexión',
      banner: 'Sin conexión — mostrando sus últimos datos de embarque guardados.',
      savedLatestBanner: 'Copia sin conexión lista para ver sin internet.',
    },
    actions: {
      undo: 'Deshacer',
      close: 'Cerrar',
      tryAgain: 'Intentar de nuevo',
      save: 'Guardar',
    },
    settings: {
      languageTitle: 'Idioma de la aplicación',
      languageSubtitle: 'Elija el idioma que le resulte más cómodo leer.',
    },
    search: {
      title: 'Buscar vuelos y viajes',
      subtitle: 'Consulte el estado de un vuelo o busque sus viajes guardados.',
      flightLookupTitle: 'Revisar cualquier vuelo hoy',
      flightPlaceholder: 'Número de vuelo (ej. BA177)',
      checkStatusButton: 'Revisar vuelo',
      savedTripsTitle: 'Buscar en mis viajes guardados',
      filterPlaceholder: 'Escriba una ciudad, aeropuerto o vuelo...',
      noSavedMatches: 'Ningún viaje guardado coincide con su búsqueda.',
      openTrip: 'Abrir viaje',
      addThisFlight: 'Guardar en Mis viajes',
    },
    celebration: {
      rebookedTitle: 'Vuelo de respaldo guardado',
      savedTripTitle: 'Viaje guardado',
      savedSettingsTitle: 'Preferencias guardadas',
      savedReceiptTitle: 'Recibo guardado',
    },
  },
  fr: {
    nav: {
      trips: 'Voyages',
      search: 'Chercher',
      alerts: 'Alertes',
      profile: 'Profil',
      addTrip: 'Ajouter un vol',
      backToTrips: 'Retour à Mes voyages',
      claims: 'Demander un remboursement',
      tips: 'Conseils utiles',
    },
    tracker: {
      label: 'Progression du vol',
      checkedIn: 'Enregistré',
      boarding: 'Embarquement',
      inTheAir: 'En vol',
      landed: 'Atterri',
    },
    calmMode: {
      badge: 'Vue calme étape par étape',
      calmHeadlineDelayed: 'Prenez votre temps. Voici trois étapes claires.',
      calmHeadlineCanceled: 'Votre vol est annulé. Vos droits restent protégés. Choisissez une action.',
      calmHeadlineDiverted: 'Votre avion a atterri ailleurs. Voici comment continuer.',
      calmHeadlineMissed: 'Vous risquez de manquer votre correspondance. Choisissez une étape.',
      stepFlightsTitle: 'Voir autres vols et plan',
      stepFlightsDetail: 'Comparer les vols calmes ou économiques et les indemnités.',
      stepNearbyTitle: 'Que faire à proximité',
      stepNearbyDetail: 'Endroits calmes, repas ou sorties rapides en attendant.',
      stepHelpTitle: 'Demander de l’aide',
      stepHelpDetail: 'Réponses simples ou lettre prête pour la compagnie.',
      seeMore: 'Voir plus de détails',
      showLess: 'Revenir à la vue calme',
    },
    slider: {
      title: 'Moins cher vs. plus calme',
      subtitle: 'Glissez à gauche pour économiser, à droite pour voyager sans stress.',
      cheapest: 'Moins cher',
      balanced: 'Équilibré',
      calmest: 'Plus calme',
      calmScoreLabel: 'Score de calme',
      whyOptionButton: 'Pourquoi cette option ?',
      priceBreakdownButton: 'Détail du prix',
      chooseFlightButton: 'Enregistrer ce choix',
      chosenFlightLabel: 'Choix enregistré',
    },
    offline: {
      badge: 'Hors ligne',
      banner: 'Hors ligne — affichage de votre dernier voyage enregistré.',
      savedLatestBanner: 'Copie hors ligne prête sans connexion internet.',
    },
    actions: {
      undo: 'Annuler',
      close: 'Fermer',
      tryAgain: 'Réessayer',
      save: 'Enregistrer',
    },
    settings: {
      languageTitle: 'Langue de l’application',
      languageSubtitle: 'Choisissez la langue la plus confortable pour vous.',
    },
    search: {
      title: 'Rechercher vols et voyages',
      subtitle: 'Vérifiez un numéro de vol ou retrouvez un voyage enregistré.',
      flightLookupTitle: 'Vérifier un vol aujourd’hui',
      flightPlaceholder: 'Numéro de vol (ex. BA177)',
      checkStatusButton: 'Vérifier le vol',
      savedTripsTitle: 'Dans vos voyages enregistrés',
      filterPlaceholder: 'Ville, aéroport ou numéro de vol...',
      noSavedMatches: 'Aucun voyage enregistré ne correspond.',
      openTrip: 'Ouvrir le voyage',
      addThisFlight: 'Ajouter à Mes voyages',
    },
    celebration: {
      rebookedTitle: 'Vol de secours enregistré',
      savedTripTitle: 'Voyage enregistré',
      savedSettingsTitle: 'Préférences enregistrées',
      savedReceiptTitle: 'Reçu enregistré',
    },
  },
  hi: {
    nav: {
      trips: 'यात्राएँ',
      search: 'खोजें',
      alerts: 'सूचनाएँ',
      profile: 'प्रोफ़ाइल',
      addTrip: 'यात्रा जोड़ें',
      backToTrips: 'मेरी यात्राओं पर वापस जाएँ',
      claims: 'एयरलाइन से पैसे माँगें',
      tips: 'उपयोगी सुझाव',
    },
    tracker: {
      label: 'यात्रा की स्थिति',
      checkedIn: 'चेक-इन हुआ',
      boarding: 'बोर्डिंग',
      inTheAir: 'उड़ान में',
      landed: 'पहुँच गया',
    },
    calmMode: {
      badge: 'शांत और सरल दृश्य',
      calmHeadlineDelayed: 'घबराएँ नहीं। आगे बढ़ने के तीन आसान कदम नीचे हैं।',
      calmHeadlineCanceled: 'आपकी उड़ान रद्द हो गई है। आपके अधिकार सुरक्षित हैं। नीचे एक कदम चुनें।',
      calmHeadlineDiverted: 'आपका विमान दूसरे हवाई अड्डे पर उतरा है। सुरक्षित आगे बढ़ने का तरीका देखें।',
      calmHeadlineMissed: 'आपकी अगली कनेक्टिंग उड़ान छूट सकती है। नीचे एक विकल्प चुनें।',
      stepFlightsTitle: 'अन्य उड़ानें और योजना देखें',
      stepFlightsDetail: 'आरामदायक या किफ़ायती उड़ानें और मुआवज़ा देखें।',
      stepNearbyTitle: 'आस-पास करने की चीज़ें',
      stepNearbyDetail: 'इंतज़ार के दौरान बैठने, खाने या घूमने की सुरक्षित जगहें।',
      stepHelpTitle: 'मदद माँगें',
      stepHelpDetail: 'आसान जवाब पाएँ या एयरलाइन के लिए पत्र लिखें।',
      seeMore: 'और विवरण देखें',
      showLess: 'सरल दृश्य पर लौटें',
    },
    slider: {
      title: 'सबसे सस्ता बनाम सबसे आरामदायक',
      subtitle: 'पैसे बचाने के लिए बाएँ और कम तनाव के लिए दाएँ सरकाएँ।',
      cheapest: 'सबसे सस्ता',
      balanced: 'संतुलित',
      calmest: 'सबसे आरामदायक',
      calmScoreLabel: 'आराम स्कोर',
      whyOptionButton: 'यह विकल्प क्यों?',
      priceBreakdownButton: 'कीमत का विवरण',
      chooseFlightButton: 'बैकअप विकल्प चुनें',
      chosenFlightLabel: 'चयनित विकल्प',
    },
    offline: {
      badge: 'ऑफ़लाइन',
      banner: 'ऑफ़लाइन — आपकी सहेजी गई बोर्डिंग जानकारी दिखाई जा रही है।',
      savedLatestBanner: 'ऑफ़लाइन कॉपी सहेजी गई — बिना इंटरनेट भी दिखेगी।',
    },
    actions: {
      undo: 'वापस लें',
      close: 'बंद करें',
      tryAgain: 'फिर कोशिश करें',
      save: 'सहेजें',
    },
    settings: {
      languageTitle: 'ऐप की भाषा',
      languageSubtitle: 'पढ़ने के लिए अपनी पसंदीदा भाषा चुनें।',
    },
    search: {
      title: 'उड़ान और यात्रा खोजें',
      subtitle: 'फ़्लाइट नंबर से लाइव स्थिति जाँचें या अपनी सहेजी गई यात्रा खोजें।',
      flightLookupTitle: 'आज की उड़ान जाँचें',
      flightPlaceholder: 'उड़ान संख्या (जैसे BA177)',
      checkStatusButton: 'उड़ान जाँचें',
      savedTripsTitle: 'आपकी सहेजी गई यात्राओं में खोजें',
      filterPlaceholder: 'शहर, एयरपोर्ट कोड या फ़्लाइट नंबर लिखें...',
      noSavedMatches: 'कोई सहेजी गई यात्रा मेल नहीं खाती।',
      openTrip: 'यात्रा खोलें',
      addThisFlight: 'मेरी यात्राओं में सहेजें',
    },
    celebration: {
      rebookedTitle: 'बैकअप उड़ान सहेजी गई',
      savedTripTitle: 'यात्रा सहेजी गई',
      savedSettingsTitle: 'सेटिंग्स सहेजी गईं',
      savedReceiptTitle: 'रसीद सहेजी गई',
    },
  },
};

interface I18nContextValue {
  language: LanguageCode;
  t: LocalizedStrings;
}

const I18nContext = createContext<I18nContextValue>({
  language: 'en',
  t: DICTIONARY.en,
});

export const I18nProvider: React.FC<{
  language?: LanguageCode;
  children: React.ReactNode;
}> = ({ language = 'en', children }) => {
  const safeLang: LanguageCode =
    language && language in DICTIONARY ? language : 'en';
  return (
    <I18nContext.Provider value={{ language: safeLang, t: DICTIONARY[safeLang] }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
