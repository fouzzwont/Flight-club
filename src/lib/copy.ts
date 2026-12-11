import {
  ClaimStatus,
  ConfidenceLevel,
  DisruptionReason,
  DisruptionSeverity,
  EligibilityVerdict,
  FlightStatus,
} from '../types/flightClub';

export const COPY = {
  brand: {
    name: 'Flight Club',
    mascotName: 'Gerald',
    footer: 'Flight Club is not part of any airline.',
    disclaimer:
      'These are estimates. Rules can change. Please check with the airline or the official authority before acting.',
  },

  landing: {
    eyebrow: 'Calm help for travelers',
    headline: 'Flight delayed or canceled? We help you know what to do next.',
    subhead:
      'Find other flights, a place to rest, and money the airline may owe you, all in one place.',
    ctaPrimary: 'Get started',
    ctaReturning: 'Go to My trips',
    ctaSecondary: 'Try a sample trip',
    geraldGreeting:
      'Hello, I am Gerald. Take your time. Let us check your flight step by step.',
    sampleCardTitle: 'Example of how we help',
    howItWorksTitle: 'How this app works',
    howItWorksSubtitle:
      'Three simple steps to find your next flight, a place to rest, and any money owed to you.',
    howItWorksSteps: [
      {
        num: 'Step 1',
        title: 'Add your flight',
        detail:
          'Type your flight number and airports, or tap "Try a sample trip" to practice first.',
      },
      {
        num: 'Step 2',
        title: 'See what to do next',
        detail:
          'View other flights you can take, nearby places to stay, and safe outings if you have a long wait.',
      },
      {
        num: 'Step 3',
        title: 'Ask the airline for money owed',
        detail:
          'Save photos of your food or hotel receipts. We write a clear letter you can send to the airline.',
      },
    ],
    tipsTitle: 'Helpful things to remember at the airport',
    tipsSubtitle: 'Simple habits that protect your time and your money.',
  },

  rules: [
    'Keep your boarding pass (your paper or phone ticket) until your trip is completely finished.',
    'Save every receipt for food, drinks, hotels, and taxis. Take a clear photo if you can.',
    'Do not accept a travel voucher (an airline gift credit) right away if you would rather have cash back.',
    'Ask the airline desk to write down why your flight was late or canceled.',
    'Charge your phone when you find a power outlet.',
    'Be patient with airport desk staff. They do not make the airline rules.',
    'Check if your flight rules cover meals, hotel rooms, or extra money.',
  ],

  nav: {
    home: 'Home',
    whatToDoNow: 'What to do now',
    help: 'Help',
    more: 'More',
    claims: 'Ask airline for money',
    receipts: 'Your expenses and receipts',
    notifications: 'Updates',
    settings: 'Settings',
    tips: 'Helpful travel tips',
    placesBeen: "Places I've been",
    newTrip: 'Add a trip',
    backToTrips: 'Back to My trips',
  },

  dashboard: {
    title: 'My trips',
    subtitle: 'Check your flights, see what to do next, and keep track of airline replies.',
    emptyTitle: 'You have no trips yet. Add your first trip to begin.',
    emptyBody:
      'You can add an upcoming flight now, or tap "Try a sample trip" to see how everything works.',
    ctaAdd: 'Add a trip',
    ctaSample: 'Try a sample trip',
    openTrip: 'Open this trip',
    editTrip: 'Edit',
    deleteTrip: 'Remove',
    confirmDeleteTitle: 'Remove this trip?',
    confirmDeleteBody:
      'This will remove the flight details, saved notes, and receipts for this trip from this device.',
    confirmDeleteYes: 'Yes, remove trip',
    confirmDeleteNo: 'Keep trip',
    filters: {
      all: 'All trips',
      disrupted: 'Problems found',
      on_time: 'On time',
    },
  },

  tripTabs: {
    overview: 'Overview',
    game_plan: 'What to do now',
    killing_time: 'Things to do nearby',
    help: 'Ask for help',
    claim: 'Ask the airline for money',
    receipts: 'Your expenses and receipts',
  },

  statusLabels: {
    on_time: 'On time',
    delayed: 'Late',
    canceled: 'Canceled',
    diverted: 'Landing at a different airport',
  } as Record<FlightStatus, string>,

  severityLabels: {
    none: '',
    minor: 'Small problem',
    major: 'Big problem',
    critical: 'Serious problem',
  } as Record<DisruptionSeverity, string>,

  eligibilityLabels: {
    yes: 'You likely qualify',
    maybe: 'You may qualify',
    no: 'You likely do not qualify',
  } as Record<EligibilityVerdict, string>,

  confidenceLabels: {
    High: 'We are very sure',
    Medium: 'We are fairly sure',
    Low: 'We are not sure',
  } as Record<ConfidenceLevel, string>,

  reasonLabels: {
    weather: 'bad weather',
    technical: 'a problem with the airplane',
    crew: 'a staff scheduling problem',
    atc: 'air traffic delays',
    operational: 'airline scheduling or planning issues',
    unknown: 'a reason the airline has not shared yet',
  } as Record<DisruptionReason, string>,

  banners: {
    onTime: 'Your flight is on time.',
    delayed: (delayFormatted: string, _reasonLabel?: string) =>
      `Your flight is ${delayFormatted} late. Here is what you can do.`,
    canceled:
      "Your flight has been canceled. Don't worry. Here are your options.",
    diverted:
      'Your plane is landing at a different airport than planned. Here is how to get to your destination.',
    missedConnection:
      'You may miss your connecting flight (your second flight). Here is what you can do.',
  },

  loading: [
    'Please wait. We are finding the best options.',
    'Checking other flights and nearby places to stay.',
    'Putting your steps together in plain words.',
  ],

  gamePlan: {
    title: 'What to do now',
    owedTitle: 'Money you may be owed',
    owedPlainExplain:
      'Compensation means money the airline may owe you for the problem with your flight.',
    stepsTitle: 'Your steps',
    stepsSubtitle: 'Follow one step at a time. Tap any step to mark it done.',
    rebookTitle: 'Other flights you can take',
    rebookSubtitle:
      'Ask the airline desk to put you on one of these flights for free before buying a new ticket.',
    staysTitle: 'Places to stay nearby',
    amenitiesTitle: 'Food, lounges, and quiet places to rest',
    noRebookOptions:
      'There are no other flights today. You may need to stay overnight. See places to stay nearby.',
    emptyPrompt:
      'Tap the button below to see other flights you can take, nearby places to stay, and simple steps to follow.',
    generateButton: 'See what to do now',
    refreshButton: 'Update options',
    schedulePricesNote:
      'Times come from airline schedules. Seats and prices must be checked with the airline.',
    sortLabels: {
      earliest: 'Earliest arrival',
      fewest_stops: 'Fewest stops',
      same_airline: 'Same airline',
    },
  },

  dataSources: {
    liveLabel: 'Live',
    sampleLabel: 'Sample data',
    cachedLabel: 'Last known',
    reasonNotGiven: 'Reason not given.',
    quotaPausedBanner: (timeText: string) =>
      `Live updates are paused for now. Showing the last known information from ${timeText}.`,
    checkAgainButton: 'Check again',
    checkAgainCooldown: (seconds: number) => `Wait ${seconds}s`,
    checkingNow: 'Checking flight...',
  },

  killingTime: {
    title: 'Things to do nearby',
    subtitle:
      'Safe places to eat, sit, or take a short walk outside the airport while you wait.',
    tooShortTitle:
      'Not enough time to leave the airport. Gerald recommends finding a comfortable seat and charging your phone.',
    tooShortBody:
      'When your wait is under 3 hours, leaving security takes too much time. Here are calm things to do inside the airport.',
    tightBuffersNote:
      'Even with a 3-hour wait, going out and coming back through security leaves too little time outside. It is safer to stay inside the airport.',
    tiers: {
      quick_escape: {
        title: 'Short outing (under 3 hours)',
        subtitle: 'One close coffee shop or park, with plenty of time to return.',
      },
      half_day: {
        title: 'Half-day outing',
        subtitle: 'Time for a relaxed meal and one museum or park nearby.',
      },
      full_day: {
        title: 'Full-day outing',
        subtitle: 'A longer visit around town while you wait for your next flight.',
      },
    },
    loadingPhotos: 'Please wait. We are loading photos of nearby places.',
    photoFallbackCaption: 'Photo could not load right now.',
    shareToast: 'Trip outing plan copied so you can send it to someone.',
    savedToast: 'Your nearby outing plan has been saved.',
    addedStopToast: 'Your list of stops has been updated.',
    safety: {
      airportBufferBanner:
        'Only leave the airport if you are sure you can return in time. Ask the airline desk if your ticket is still safe and whether you need to pick up your checked bags first.',
      visaPromptTitle: 'Passport and entry check',
      visaPromptBody:
        'Check if you need a visa or passport stamp before leaving the airport.',
      visaAcknowledgeLabel:
        'I checked my passport and entry rules for leaving the airport.',
      hoursNotice:
        'Opening hours come from local schedules. Please check before you go.',
      afterDarkNotice:
        'Part of this outing is after dark. Stay in well-lit public places and plan your ride back to the airport ahead of time.',
      alarmSetToast: (hhmm: string) =>
        `Reminder set for ${hhmm} local time. We will notify you before you need to head back.`,
      alarmClearedToast: 'Return reminder turned off.',
      alarmTriggeredTitle: (flight: string) =>
        `${flight}: Time to go back to the airport`,
      alarmTriggeredBody: (hhmm: string, iata: string) =>
        `It is ${hhmm}. Please head back to ${iata} airport now so you have plenty of time for security and your boarding door (gate).`,
    },
  },

  helpChat: {
    title: 'Help',
    subtitle: 'Ask a question in plain words. We give calm, step-by-step answers.',
    placeholder: 'Type your question here...',
    sendButton: 'Send',
    explainSimplerButton: 'Explain in simpler words',
    readAloudButton: 'Read this aloud',
    stopReadingButton: 'Stop reading',
    quickPrompts: [
      'Am I owed money?',
      'Find me another flight',
      'Write a message to the airline',
      'What should I do right now?',
    ],
    emptyGreeting:
      'Hello. Tell me what happened with your flight, or tap one of the questions below. I will answer in short, simple steps.',
  },

  claim: {
    title: 'Ask the airline for money',
    subtitle:
      'Use this page to write a polite letter asking the airline for money owed and to track their reply.',
    plainExplain:
      'A claim is a simple written request asking the airline to pay you back for extra costs or pay money owed under travel rules.',
    draftButton: 'Write a letter to the airline',
    redraftButton: 'Update letter with latest receipts',
    copyButton: 'Copy letter',
    copiedToast: 'Letter copied.',
    emailButton: 'Open in email',
    pdfButton: 'Save as PDF',
    statusLabels: {
      Draft: 'Not sent yet',
      Sent: 'Sent',
      'Awaiting response': 'Waiting for a reply',
      Paid: 'Paid',
      Rejected: 'Not accepted',
    } as Record<ClaimStatus, string>,
    statusMessages: {
      Draft:
        'Not sent yet. Check your name, booking code, and receipts before sending this letter.',
      Sent: 'Your request was sent to the airline.',
      'Awaiting response':
        'Waiting for a reply. Write down the date of any message from the airline.',
      Paid: 'The airline has paid you.',
      Rejected:
        'The airline did not accept your request. You can try again. We can help.',
    } as Record<ClaimStatus, string>,
  },

  receipts: {
    title: 'Your expenses and receipts',
    empty:
      'You have not added any receipts yet. Add any meal, hotel, or taxi receipt you paid for.',
    addTitle: 'Add a receipt',
    note: 'Save receipts for reasonable meals, hotel rooms, and taxis caused by the delay. Airlines often ask for itemized receipts (showing each item paid).',
    confirmDeleteTitle: 'Remove this receipt?',
    confirmDeleteBody: 'This receipt will be removed from your trip list.',
    confirmDeleteYes: 'Yes, remove receipt',
    confirmDeleteNo: 'Keep receipt',
  },

  notifications: {
    title: 'Updates',
    subtitle: 'Flight status changes, reminders to return to the airport, and airline request updates.',
    empty: 'There are no new updates right now.',
    markAllRead: 'Mark all as read',
  },

  settings: {
    title: 'Settings',
    subtitle: 'Adjust text size, screen colors, your home airport, and a family contact.',
    textSizeLabel: 'Text size',
    themeLabel: 'Screen theme',
    homeAirportLabel: 'Home airport',
    currencyLabel: 'Money currency to show',
    contactTitle: 'Call or message someone',
    contactSubtitle:
      'Save a family member or close friend so you can call them or send your flight plan in one tap.',
    dangerTitle: 'Start fresh (delete saved data)',
    clearPrompt:
      'This removes all your trips, letters, updates, and receipts from this device.',
    clearConfirmTitle: 'Delete all saved trips and receipts?',
    clearConfirm: 'Yes, delete everything',
    clearCancel: 'No, keep my trips',
    clearSuccess: 'All saved trips and receipts have been removed.',
  },

  errors: {
    generic: 'Something went wrong. Please try again.',
    offline: 'No internet connection. Please check your connection.',
    missingKey:
      'Live help needs an internet connection and server setup. Your trip calculator and saved notes still work offline.',
    notFoundTitle: "We can't find this page. Please go back to Home.",
    notFoundButton: 'Go back to Home',
  },

  demo: {
    summonLabel: 'Show a sample problem',
    delay2h: '2 hours late',
    delay4h: '4 hours late',
    canceled: 'Flight canceled',
    missedConnection: 'Missed second flight',
    resetOnTime: 'Back to On time',
  },

  auth: {
    splashTagline: 'Flight delayed? We help you get moving.',
    welcomeGoogle: 'Continue with Google',
    welcomeEmail: 'Sign in / Sign up with email',
    welcomeGuest: 'Continue as guest',
    signInTab: 'Sign in',
    createAccountTab: 'Create account',
    emailLabel: 'Email address',
    emailHint: 'Example: mary.smith@example.com',
    passwordLabel: 'Password',
    passwordHint: 'Use at least 8 characters',
    nameLabel: 'Your full name',
    nameHint: 'Used to greet you and fill in your airline letters.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    forgotPasswordLink: 'Forgot password?',
    forgotPasswordTitle: 'Reset your password',
    forgotPasswordSubtitle:
      'Enter the email address you used for Flight Club. We will email you a link to pick a new password.',
    forgotPasswordSubmit: 'Send reset email',
    forgotPasswordSuccess:
      'We sent a link to your email. Please check your inbox and spam folder.',
    termsLabelPrefix: 'I agree to the',
    termsLink: 'Terms of Use',
    privacyLink: 'Privacy Policy',
    termsRequiredError:
      'Please check the box to accept the Terms of Use and Privacy Policy before creating your account.',
    guestBanner:
      'You are using a guest account. Your trips will not be saved permanently — create an account to keep them.',
    guestBannerCta: 'Create account',
    checkingSession: 'Checking your account...',
    signingIn: 'Signing you in...',
    signOutButton: 'Sign out',
    signOutConfirmTitle: 'Sign out of Flight Club?',
    signOutConfirmBody:
      'Your saved trips stay safely in your account. You can sign back in anytime.',
    signOutConfirmYes: 'Yes, sign out',
    signOutConfirmNo: 'Stay signed in',
    deleteAccountButton: 'Delete my account and data',
    deleteAccountConfirmTitle: 'Delete your account and all saved data?',
    deleteAccountConfirmBody:
      'This permanently removes your account, trips, receipts, letters, and updates. This cannot be undone.',
    deleteAccountConfirmYes: 'Yes, delete my account',
    deleteAccountConfirmNo: 'Keep my account',
    linkedAccountsTitle: 'Linked accounts',
    linkedAccountsGoogleOnly:
      'You sign in with Google. If you ever sign in with an email and password using the same email, Google and password accounts stay separate unless you use the same sign-in button you started with.',
    linkedAccountsPasswordOnly:
      'You sign in with your email and password. Please use that same email and password each time you visit.',
    linkedAccountsBoth:
      'Your account works with both Google and your email and password.',
    migrateTitle: 'Keep your sample trips?',
    migrateBody:
      'You tried some trips as a guest on this device. Would you like to copy them into your saved account?',
    migrateYes: 'Yes, keep them in my account',
    migrateNo: 'No, start with a fresh account',
    onboardingTitle: 'Welcome to Flight Club',
    onboardingSubtitle:
      'Let us set a few simple preferences so the app is easy for you to read and use. You can skip this step anytime.',
    onboardingSkip: 'Skip for now',
    onboardingContinueAdd: 'Add my first trip',
    onboardingContinueSample: 'Try a sample trip',
    onboardingSaveOnly: 'Go to My trips',
  },
} as const;

