import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  Info,
  Loader2,
  LogOut,
  Monitor,
  Palette,
  Radio,
  Ticket,
  Trash2,
  Type,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { AirportSelect } from '../components/AirportSelect';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GeraldMascot } from '../components/GeraldMascot';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { HowItWorksGuide } from '../components/HowItWorksGuide';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { TravelerPass } from '../components/TravelerPass';
import { findAirportByIata } from '../data/airports';
import { formatBookingMoney } from '../lib/bookingRanking';
import { COPY } from '../lib/copy';
import { formatPlainDate } from '../lib/dateFormat';
import { triggerHaptic } from '../lib/haptics';
import { useI18n } from '../lib/i18n';
import { fetchRuntimeFlightConfig } from '../services/flightDataProvider';
import {
  getStaggerContainerVariants,
  getStaggerItemVariants,
} from '../lib/motion';
import {
  getSystemDefaultTheme,
  normalizeTheme,
  THEME_OPTIONS,
} from '../lib/themes';
import {
  BagPreference,
  BookingOrderSummary,
  MealPreference,
  SavedTraveler,
  SeatPreference,
} from '../types/booking';
import {
  AuthProviderId,
  FlightDataRuntimeConfig,
  LanguageCode,
  PreferredCurrency,
  TextSizeOption,
  ThemeOption,
  UserSettings,
} from '../types/flightClub';

interface SettingsPageProps {
  settings: UserSettings;
  tripsCount?: number;
  orders?: BookingOrderSummary[];
  userInfo: {
    isAuthenticated: boolean;
    isGuest: boolean;
    displayName: string;
    email: string;
    photoURL?: string;
    linkedProviders: AuthProviderId[];
  };
  onBack: () => void;
  onSaveSettings: (settings: UserSettings) => void;
  onBookAgain?: (traveler: SavedTraveler) => void;
  onClearAllData: () => void;
  onSignOut: () => Promise<void>;
  onDeleteAccount: (recentPassword?: string) => Promise<void>;
  onOpenAuth: (mode?: 'signin' | 'signup') => void;
  onGoogleSignIn: () => Promise<void>;
}

const CURRENCIES: PreferredCurrency[] = ['USD', 'EUR', 'GBP', 'INR', 'CAD'];

const TEXT_SIZE_OPTIONS: Array<{
  value: TextSizeOption;
  label: string;
  samplePx: string;
}> = [
  { value: 'normal', label: 'Normal', samplePx: '18px' },
  { value: 'large', label: 'Large', samplePx: '20px' },
  { value: 'xlarge', label: 'Extra large', samplePx: '22px' },
];

const SEAT_PREFERENCE_OPTIONS: Array<{ value: SeatPreference; label: string }> = [
  { value: 'any', label: 'Any seat' },
  { value: 'window', label: 'Window seat' },
  { value: 'aisle', label: 'Aisle seat' },
  { value: 'extra_legroom', label: 'Extra legroom' },
];

const MEAL_PREFERENCE_OPTIONS: Array<{ value: MealPreference; label: string }> = [
  { value: 'standard', label: 'Standard meal' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'halal', label: 'Halal' },
  { value: 'jain', label: 'Jain' },
  { value: 'gluten_free', label: 'Gluten-free' },
];

const BAG_PREFERENCE_OPTIONS: Array<{ value: BagPreference; label: string }> = [
  { value: 'carry_on_only', label: 'Carry-on bag only' },
  { value: 'one_checked_bag', label: '1 checked suitcase included' },
];

function buildDefaultDestinationForHome(homeIata: string): string {
  const upper = (homeIata || 'LHR').toUpperCase();
  if (upper === 'MAA') return 'BLR';
  if (upper === 'DEL') return 'BOM';
  if (upper === 'BOM') return 'DEL';
  if (upper === 'BLR') return 'MAA';
  if (upper === 'JFK') return 'LHR';
  return 'JFK';
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  tripsCount = 0,
  orders = [],
  userInfo,
  onBack,
  onSaveSettings,
  onBookAgain,
  onClearAllData,
  onSignOut,
  onDeleteAccount,
  onOpenAuth,
  onGoogleSignIn,
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { t } = useI18n();
  const sectionContainerVariants = getStaggerContainerVariants(
    reducedMotion,
    0.06,
    0.04
  );
  const sectionItemVariants = getStaggerItemVariants(reducedMotion, 12);

  const [homeAirport, setHomeAirport] = useState(
    findAirportByIata(settings.homeAirportIata) || findAirportByIata('LHR')!
  );
  const [currency, setCurrency] = useState<PreferredCurrency>(
    settings.preferredCurrency
  );
  const [textSize, setTextSize] = useState<TextSizeOption>(
    settings.textSize || 'normal'
  );
  const [theme, setTheme] = useState<ThemeOption>(
    normalizeTheme(settings.theme)
  );
  const [language, setLanguage] = useState<LanguageCode>(
    settings.language || 'en'
  );
  const [contactName, setContactName] = useState(
    settings.emergencyContactName || ''
  );
  const [contactPhone, setContactPhone] = useState(
    settings.emergencyContactPhone || ''
  );
  const [contactEmail, setContactEmail] = useState(
    settings.emergencyContactEmail || ''
  );

  // Multiple family Traveler Passes
  const [activePassIndex, setActivePassIndex] = useState(0);
  const [editingPassIdx, setEditingPassIdx] = useState<number | 'new' | null>(null);
  const [draftTraveler, setDraftTraveler] = useState<SavedTraveler | null>(null);
  const [draftError, setDraftError] = useState('');

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [confirmDeleteAccountOpen, setConfirmDeleteAccountOpen] =
    useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [flightConfig, setFlightConfig] = useState<FlightDataRuntimeConfig | null>(null);

  const travelerPasses: SavedTraveler[] = React.useMemo(() => {
    if (settings.savedTravelers && settings.savedTravelers.length > 0) {
      return settings.savedTravelers.map((item, idx) => ({
        ...item,
        id: item.id || `traveler-${idx}`,
        homeAirportIata: item.homeAirportIata || settings.homeAirportIata || 'LHR',
        usualOriginIata:
          item.usualOriginIata ||
          item.homeAirportIata ||
          settings.homeAirportIata ||
          'MAA',
        usualDestinationIata:
          item.usualDestinationIata ||
          buildDefaultDestinationForHome(
            item.usualOriginIata || item.homeAirportIata || settings.homeAirportIata
          ),
        mealPreference: item.mealPreference || 'standard',
      }));
    }
    if (settings.savedTraveler) {
      const originIata =
        settings.savedTraveler.usualOriginIata ||
        settings.savedTraveler.homeAirportIata ||
        settings.homeAirportIata ||
        'LHR';
      return [
        {
          ...settings.savedTraveler,
          id: settings.savedTraveler.id || 'traveler-primary',
          relationLabel: settings.savedTraveler.relationLabel || 'Primary',
          homeAirportIata:
            settings.savedTraveler.homeAirportIata || settings.homeAirportIata || 'LHR',
          usualOriginIata: originIata,
          usualDestinationIata:
            settings.savedTraveler.usualDestinationIata ||
            buildDefaultDestinationForHome(originIata),
          mealPreference: settings.savedTraveler.mealPreference || 'standard',
        },
      ];
    }
    const homeIata = settings.homeAirportIata || 'LHR';
    return [
      {
        id: 'traveler-primary',
        relationLabel: 'Primary',
        fullName:
          userInfo.displayName && userInfo.displayName !== 'Traveler'
            ? userInfo.displayName
            : 'Primary Traveler',
        email: userInfo.email || '',
        phone: '',
        homeAirportIata: homeIata,
        usualOriginIata: homeIata,
        usualDestinationIata: buildDefaultDestinationForHome(homeIata),
        seatPreference: 'window',
        bagPreference: 'carry_on_only',
        mealPreference: 'standard',
      },
    ];
  }, [
    settings.homeAirportIata,
    settings.savedTraveler,
    settings.savedTravelers,
    userInfo.displayName,
    userInfo.email,
  ]);

  const safePassIndex = Math.min(activePassIndex, Math.max(0, travelerPasses.length - 1));
  const currentPass = travelerPasses[safePassIndex] || travelerPasses[0];

  useEffect(() => {
    let active = true;
    fetchRuntimeFlightConfig()
      .then((cfg) => {
        if (active) setFlightConfig(cfg);
      })
      .catch(() => {
        // ignore if server endpoint is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setHomeAirport(
      findAirportByIata(settings.homeAirportIata) || findAirportByIata('LHR')!
    );
    setCurrency(settings.preferredCurrency);
    setTextSize(settings.textSize || 'normal');
    setTheme(normalizeTheme(settings.theme));
    setLanguage(settings.language || 'en');
    setContactName(settings.emergencyContactName || '');
    setContactPhone(settings.emergencyContactPhone || '');
    setContactEmail(settings.emergencyContactEmail || '');
  }, [settings]);

  const applyImmediateDisplaySetting = (
    nextTextSize: TextSizeOption,
    nextTheme: ThemeOption,
    nextLanguage: LanguageCode = language
  ) => {
    triggerHaptic('light');
    setTextSize(nextTextSize);
    setTheme(nextTheme);
    setLanguage(nextLanguage);
    onSaveSettings({
      ...settings,
      homeAirportIata: homeAirport.iata,
      preferredCurrency: currency,
      textSize: nextTextSize,
      theme: nextTheme,
      language: nextLanguage,
      emergencyContactName: contactName.trim(),
      emergencyContactPhone: contactPhone.trim(),
      emergencyContactEmail: contactEmail.trim(),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('success');
    onSaveSettings({
      ...settings,
      homeAirportIata: homeAirport.iata,
      preferredCurrency: currency,
      textSize,
      theme,
      language,
      emergencyContactName: contactName.trim(),
      emergencyContactPhone: contactPhone.trim(),
      emergencyContactEmail: contactEmail.trim(),
    });
  };

  const openPassEditor = (indexOrNew: number | 'new') => {
    triggerHaptic('light');
    setDraftError('');
    if (indexOrNew === 'new') {
      const baseHome = homeAirport.iata || 'LHR';
      setDraftTraveler({
        id: `traveler-${Date.now()}`,
        relationLabel: 'Family',
        fullName: '',
        email: userInfo.email || '',
        phone: '',
        dateOfBirth: '',
        homeAirportIata: baseHome,
        usualOriginIata: baseHome,
        usualDestinationIata: buildDefaultDestinationForHome(baseHome),
        seatPreference: 'any',
        bagPreference: 'carry_on_only',
        mealPreference: 'standard',
      });
    } else {
      const target = travelerPasses[indexOrNew];
      if (!target) return;
      setDraftTraveler({ ...target });
    }
    setEditingPassIdx(indexOrNew);
  };

  const handleSavePassDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTraveler) return;
    if (draftTraveler.fullName.trim().length < 2) {
      setDraftError('Please enter the traveler’s full name.');
      return;
    }
    if (
      draftTraveler.dateOfBirth &&
      !/^\d{4}-\d{2}-\d{2}$/.test(draftTraveler.dateOfBirth.trim())
    ) {
      setDraftError('Please choose a valid date of birth.');
      return;
    }

    const cleaned: SavedTraveler = {
      ...draftTraveler,
      id: draftTraveler.id || `traveler-${Date.now()}`,
      relationLabel: (draftTraveler.relationLabel || 'Family').trim().slice(0, 40),
      fullName: draftTraveler.fullName.trim().slice(0, 120),
      email: draftTraveler.email.trim().slice(0, 200),
      phone: draftTraveler.phone.trim().slice(0, 40),
      dateOfBirth: draftTraveler.dateOfBirth?.trim() || undefined,
      homeAirportIata: (draftTraveler.homeAirportIata || homeAirport.iata).toUpperCase(),
      usualOriginIata: (
        draftTraveler.usualOriginIata ||
        draftTraveler.homeAirportIata ||
        homeAirport.iata
      ).toUpperCase(),
      usualDestinationIata: (
        draftTraveler.usualDestinationIata ||
        buildDefaultDestinationForHome(draftTraveler.homeAirportIata || homeAirport.iata)
      ).toUpperCase(),
    };

    const nextList = [...travelerPasses];
    let nextActive = safePassIndex;
    if (editingPassIdx === 'new') {
      nextList.push(cleaned);
      nextActive = nextList.length - 1;
    } else if (typeof editingPassIdx === 'number') {
      nextList[editingPassIdx] = cleaned;
      nextActive = editingPassIdx;
    }

    triggerHaptic('success');
    onSaveSettings({
      ...settings,
      savedTraveler: nextList[0],
      savedTravelers: nextList.slice(0, 10),
    });
    setActivePassIndex(nextActive);
    setEditingPassIdx(null);
    setDraftTraveler(null);
  };

  const handleDeletePass = (idx: number) => {
    if (travelerPasses.length <= 1) return;
    triggerHaptic('medium');
    const nextList = travelerPasses.filter((_, i) => i !== idx);
    onSaveSettings({
      ...settings,
      savedTraveler: nextList[0],
      savedTravelers: nextList,
    });
    setActivePassIndex(Math.max(0, idx - 1));
    setEditingPassIdx(null);
    setDraftTraveler(null);
  };

  const hasPasswordProvider = userInfo.linkedProviders.includes('password');
  const hasGoogleProvider = userInfo.linkedProviders.includes('google.com');
  const linkedNote =
    hasGoogleProvider && hasPasswordProvider
      ? COPY.auth.linkedAccountsBoth
      : hasGoogleProvider
        ? COPY.auth.linkedAccountsGoogleOnly
        : COPY.auth.linkedAccountsPasswordOnly;

  const initials = (userInfo.displayName || userInfo.email || 'FC')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleDeleteAccountConfirm = async () => {
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deletePassword || undefined);
      setConfirmDeleteAccountOpen(false);
      setDeletePassword('');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : COPY.errors.generic);
    } finally {
      setDeletingAccount(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: 'var(--fc-surface)',
    borderColor: 'var(--fc-border)',
    color: 'var(--fc-text)',
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--fc-surface)',
    borderColor: 'var(--fc-border)',
    color: 'var(--fc-text)',
  };

  return (
    <motion.div
      className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6"
      initial={reducedMotion ? false : 'hidden'}
      animate="visible"
      variants={sectionContainerVariants}
    >
      <motion.div variants={sectionItemVariants} className="space-y-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-3 -ml-3 rounded-xl inline-flex items-center gap-2 text-sm font-semibold"
          style={{ color: 'var(--fc-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{COPY.nav.backToTrips}</span>
        </button>
        <div className="flex items-start gap-4">
          <GeraldMascot size="md" mood="gentle" />
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">
              {COPY.settings.title}
            </h1>
            <p className="text-base mt-1" style={{ color: 'var(--fc-muted)' }}>
              {COPY.settings.subtitle}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Retro Boarding-Pass Traveler Passes (Swipeable Family Carousel) */}
      <motion.section variants={sectionItemVariants} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
              <Ticket className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} aria-hidden="true" />
              <span>Traveler passes</span>
            </h2>
            <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
              Swipe or switch between family passes for one-tap repeat booking.
            </p>
          </div>

          <button
            type="button"
            disabled={travelerPasses.length >= 10}
            onClick={() => openPassEditor('new')}
            className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-text)',
            }}
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>Add family member</span>
          </button>
        </div>

        {/* Swipeable Boarding Pass Container */}
        <motion.div
          key={currentPass.id || safePassIndex}
          drag={travelerPasses.length > 1 ? 'x' : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.18}
          onDragEnd={(_event, info) => {
            if (travelerPasses.length <= 1) return;
            if (info.offset.x < -55) {
              triggerHaptic('light');
              setActivePassIndex((idx) => (idx + 1) % travelerPasses.length);
            } else if (info.offset.x > 55) {
              triggerHaptic('light');
              setActivePassIndex(
                (idx) => (idx - 1 + travelerPasses.length) % travelerPasses.length
              );
            }
          }}
          className={travelerPasses.length > 1 ? 'cursor-grab active:cursor-grabbing' : undefined}
        >
          <TravelerPass
            variant="traveler"
            traveler={currentPass}
            tripsCount={currentPass.tripsCount ?? tripsCount}
            onBookAgain={onBookAgain}
            onEdit={() => openPassEditor(safePassIndex)}
          />
        </motion.div>

        {/* Pass Carousel Switcher Bar */}
        {travelerPasses.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous family traveler pass"
                onClick={() => {
                  triggerHaptic('light');
                  setActivePassIndex(
                    (idx) => (idx - 1 + travelerPasses.length) % travelerPasses.length
                  );
                }}
                className="min-h-[48px] min-w-[48px] rounded-xl border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next family traveler pass"
                onClick={() => {
                  triggerHaptic('light');
                  setActivePassIndex((idx) => (idx + 1) % travelerPasses.length);
                }}
                className="min-h-[48px] min-w-[48px] rounded-xl border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--fc-surface)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {travelerPasses.map((member, idx) => {
                const active = idx === safePassIndex;
                return (
                  <button
                    key={member.id || idx}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActivePassIndex(idx);
                    }}
                    className="min-h-[44px] px-3 py-1 rounded-xl border text-xs font-bold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--fc-primary)',
                            borderColor: 'var(--fc-primary)',
                            color: 'var(--fc-primary-fg)',
                          }
                        : {
                            backgroundColor: 'var(--fc-surface)',
                            borderColor: 'var(--fc-border)',
                            color: 'var(--fc-text)',
                          }
                    }
                  >
                    {member.fullName.split(' ')[0] || `Traveler ${idx + 1}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved Booking Order Summaries (Firestore for signed-in users, device-only for guests) */}
        {orders.length > 0 && (
          <div className="border rounded-2xl p-4 sm:p-5 space-y-3" style={cardStyle}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">Recent booking orders</h3>
              <span className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                {userInfo.isAuthenticated ? 'Saved to your account' : 'Temporary guest session'}
              </span>
            </div>
            <div className="space-y-2">
              {orders.slice(0, 5).map((ord) => (
                <div
                  key={ord.orderId}
                  className="p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-sm"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                  }}
                >
                  <div>
                    <div className="font-bold">
                      {ord.originIata} → {ord.destinationIata} · {ord.flightNumber}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--fc-muted)' }}>
                      {formatPlainDate(ord.date)} · Ref:{' '}
                      <span className="font-mono font-bold">{ord.bookingReference}</span>
                      {ord.isTestOrder ? ' · Test mode' : ''}
                    </div>
                  </div>
                  <div className="font-mono font-bold">
                    {formatBookingMoney(ord.totalAmount, ord.currency)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.section>

      {/* Profile and Account Section */}
      <motion.section variants={sectionItemVariants} className="border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm" style={cardStyle}>
        <div className="flex items-center gap-2 text-lg font-bold">
          <User className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
          <span>Profile and account</span>
        </div>

        {userInfo.isAuthenticated ? (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {userInfo.photoURL ? (
                <img
                  src={userInfo.photoURL}
                  alt={userInfo.displayName || 'Your profile photo'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border-2 shrink-0"
                  style={{ borderColor: 'var(--fc-border)' }}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-16 h-16 rounded-full font-bold text-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: 'var(--fc-tint-bg)',
                    borderColor: 'var(--fc-tint-border)',
                    color: 'var(--fc-primary)',
                  }}
                >
                  {initials || 'FC'}
                </div>
              )}

              <div className="space-y-1 min-w-0">
                <div className="text-xl font-bold truncate">
                  {userInfo.displayName || 'Flight Club traveler'}
                </div>
                {userInfo.email && (
                  <div className="text-sm sm:text-base truncate" style={{ color: 'var(--fc-muted)' }}>
                    {userInfo.email}
                  </div>
                )}
                <div className="text-sm" style={{ color: 'var(--fc-muted)' }}>
                  Home airport:{' '}
                  <span className="font-mono font-bold" style={{ color: 'var(--fc-text)' }}>
                    {homeAirport.iata}
                  </span>{' '}
                  ({homeAirport.city})
                </div>
              </div>
            </div>

            <div
              className="p-4 rounded-xl border flex items-start gap-3"
              style={{
                backgroundColor: 'var(--fc-surface-alt)',
                borderColor: 'var(--fc-border)',
              }}
            >
              <Info className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--fc-primary)' }} />
              <div className="space-y-1">
                <div className="text-sm font-bold">
                  {COPY.auth.linkedAccountsTitle}
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                  {linkedNote}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmSignOutOpen(true)}
                className="min-h-[48px] px-5 py-2.5 border rounded-xl text-base font-bold inline-flex items-center justify-center gap-2 transition-colors"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{COPY.auth.signOutButton}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeletePassword('');
                  setConfirmDeleteAccountOpen(true);
                }}
                className="min-h-[48px] px-5 py-2.5 border rounded-xl text-base font-bold inline-flex items-center justify-center gap-2 transition-colors"
                style={{
                  backgroundColor: 'var(--fc-danger-bg)',
                  borderColor: 'var(--fc-danger-border)',
                  color: 'var(--fc-danger)',
                }}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>{COPY.auth.deleteAccountButton}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-base leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
              You are using a guest account. Your sample trips stay on this device only. Create an account to save your trips safely across devices.
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3">
              <GoogleSignInButton
                loading={googleLoading}
                onClick={async () => {
                  setGoogleLoading(true);
                  try {
                    await onGoogleSignIn();
                  } finally {
                    setGoogleLoading(false);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="min-h-[52px] px-5 py-3 rounded-xl text-base font-bold inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--fc-primary)',
                  color: 'var(--fc-primary-fg)',
                }}
              >
                <UserPlus className="w-5 h-5" aria-hidden="true" />
                <span>Create account or sign in</span>
              </button>
            </div>
          </div>
        )}
      </motion.section>

      {/* Text size & 5-Theme Switcher */}
      <motion.section variants={sectionItemVariants} className="border rounded-2xl p-5 sm:p-6 space-y-6 shadow-sm" style={cardStyle}>
        {/* Language Switcher */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-base font-bold">
            <Globe className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
            <span>{t.settings.languageTitle}</span>
          </div>
          <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            {t.settings.languageSubtitle}
          </p>
          <LanguageSwitcher
            value={language}
            onChange={(nextLang) =>
              applyImmediateDisplaySetting(textSize, theme, nextLang)
            }
          />
        </div>

        {/* Text Size */}
        <div className="pt-5 border-t space-y-2.5" style={{ borderColor: 'var(--fc-border)' }}>
          <div className="flex items-center gap-2 text-base font-bold">
            <Type className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
            <span>{COPY.settings.textSizeLabel}</span>
          </div>
          <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            Choose a text size that feels comfortable to read.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TEXT_SIZE_OPTIONS.map((opt) => {
              const active = textSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyImmediateDisplaySetting(opt.value, theme)}
                  className="min-h-[52px] px-4 py-2.5 rounded-xl border text-left transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--fc-primary)',
                          borderColor: 'var(--fc-primary)',
                          color: 'var(--fc-primary-fg)',
                          fontWeight: 700,
                        }
                      : {
                          backgroundColor: 'var(--fc-surface-alt)',
                          borderColor: 'var(--fc-border)',
                          color: 'var(--fc-text)',
                          fontWeight: 600,
                        }
                  }
                >
                  <div className="text-base">{opt.label}</div>
                  <div className="text-xs opacity-85">{opt.samplePx} base size</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 5-Theme Switcher */}
        <div className="pt-5 border-t space-y-3" style={{ borderColor: 'var(--fc-border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-bold">
              <Palette className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
              <span>Color theme</span>
            </div>
            <button
              type="button"
              onClick={() =>
                applyImmediateDisplaySetting(textSize, getSystemDefaultTheme())
              }
              className="min-h-[44px] px-3.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--fc-surface-alt)',
                borderColor: 'var(--fc-border)',
                color: 'var(--fc-text)',
              }}
            >
              <Monitor className="w-4 h-4" />
              <span>Use device setting</span>
            </button>
          </div>
          <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            All five themes are checked for clear reading contrast and saved to your account.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyImmediateDisplaySetting(textSize, opt.id)}
                  className="min-h-[84px] p-4 rounded-2xl border-2 text-left transition-all flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: opt.surface,
                    borderColor: active ? opt.primary : opt.border,
                    color: opt.text,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-base">
                      {opt.label}
                    </span>
                    {active && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold"
                        style={{
                          backgroundColor: opt.primary,
                          color: opt.primaryFg,
                        }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Active
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-snug" style={{ color: opt.muted }}>
                    {opt.shortDescription}
                  </p>

                  {/* Palette swatch bar */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <span
                      className="w-6 h-4 rounded border"
                      style={{ backgroundColor: opt.bg, borderColor: opt.border }}
                      title="Background"
                    />
                    <span
                      className="w-6 h-4 rounded"
                      style={{ backgroundColor: opt.primary }}
                      title="Primary"
                    />
                    <span
                      className="w-6 h-4 rounded"
                      style={{ backgroundColor: opt.accent }}
                      title="Accent"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* Travel defaults & Family contact */}
      <motion.form
        variants={sectionItemVariants}
        onSubmit={handleSubmit}
        className="border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
        style={cardStyle}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <AirportSelect
            id="settings-home-airport"
            label={COPY.settings.homeAirportLabel}
            value={homeAirport}
            onChange={setHomeAirport}
          />

          <div>
            <label
              htmlFor="settings-currency"
              className="block text-sm font-medium mb-1.5"
              style={{ color: 'var(--fc-muted)' }}
            >
              {COPY.settings.currencyLabel}
            </label>
            <select
              id="settings-currency"
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value as PreferredCurrency)
              }
              className="w-full min-h-[48px] px-3 py-2 border rounded-xl font-mono text-base"
              style={inputStyle}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--fc-border)' }}>
          <div>
            <h2 className="text-base font-bold">
              {COPY.settings.contactTitle}
            </h2>
            <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
              {COPY.settings.contactSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="settings-contact-name"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--fc-muted)' }}
              >
                Person&apos;s name
              </label>
              <input
                id="settings-contact-name"
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="For example, Sarah"
                className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor="settings-contact-phone"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--fc-muted)' }}
              >
                Phone number
              </label>
              <input
                id="settings-contact-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+1 555 234 5678"
                className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                style={inputStyle}
              />
            </div>
            <div>
              <label
                htmlFor="settings-contact-email"
                className="block text-xs font-semibold mb-1"
                style={{ color: 'var(--fc-muted)' }}
              >
                Email address
              </label>
              <input
                id="settings-contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="family@example.com"
                className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t" style={{ borderColor: 'var(--fc-border)' }}>
          <button
            type="submit"
            className="min-h-[48px] px-6 py-2 text-base font-bold rounded-xl transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--fc-primary)',
              color: 'var(--fc-primary-fg)',
            }}
          >
            Save settings
          </button>
        </div>
      </motion.form>

      {/* Data sources status */}
      <motion.section
        variants={sectionItemVariants}
        className="border rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
        style={cardStyle}
      >
        <div className="flex items-center gap-2 text-lg font-bold">
          <Radio className="w-5 h-5" style={{ color: 'var(--fc-primary)' }} />
          <span>Data sources</span>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
          This shows where Flight Club gets your flight and hotel information.
        </p>

        {flightConfig ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                className="p-3.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="text-xs font-medium" style={{ color: 'var(--fc-muted)' }}>
                  Mode
                </div>
                <div className="text-base font-bold mt-0.5">
                  {flightConfig.dataMode === 'live' && flightConfig.configured
                    ? 'Live flight data'
                    : 'Demo / Sample data'}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--fc-muted)' }}>
                  Provider: {flightConfig.providerName}
                </div>
              </div>

              <div
                className="p-3.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="text-xs font-medium" style={{ color: 'var(--fc-muted)' }}>
                  Today&apos;s live checks
                </div>
                <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {flightConfig.dailyUsed} of {flightConfig.dailyLimit}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--fc-muted)' }}>
                  Resets daily
                </div>
              </div>

              <div
                className="p-3.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                }}
              >
                <div className="text-xs font-medium" style={{ color: 'var(--fc-muted)' }}>
                  Monthly live checks
                </div>
                <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                  {flightConfig.monthlyUsed} of {flightConfig.monthlyLimit}
                </div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--fc-muted)' }}>
                  Protected by 5-minute cache
                </div>
              </div>
            </div>

            {flightConfig.quotaPaused && (
              <div
                className="p-3.5 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--fc-warning-bg)',
                  borderColor: 'var(--fc-warning-border)',
                  color: 'var(--fc-warning)',
                }}
              >
                Live updates are paused for now because the check limit was reached. Last known flight details are still shown.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <div className="font-bold">What is live</div>
                <ul className="list-disc pl-5 space-y-1" style={{ color: 'var(--fc-muted)' }}>
                  <li>Flight status, updated times, terminal, and gate</li>
                  <li>Other flights leaving from your airport and nearby city airports</li>
                  <li>Nearby hotels and places to visit while you wait</li>
                </ul>
              </div>
              <div className="space-y-1">
                <div className="font-bold">What is not live</div>
                <ul className="list-disc pl-5 space-y-1" style={{ color: 'var(--fc-muted)' }}>
                  <li>Ticket prices and open seat counts (check with the airline link)</li>
                  <li>Hotel room prices (check with the hotel link)</li>
                  <li>Sample trips marked &ldquo;Sample data&rdquo; are for practice only</li>
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm" style={{ color: 'var(--fc-muted)' }}>
            Checking connection details...
          </p>
        )}
      </motion.section>

      {/* How this app works */}
      <motion.div variants={sectionItemVariants}>
        <HowItWorksGuide compact />
      </motion.div>

      {/* Clear All Trips / Saved Data */}
      <motion.section
        variants={sectionItemVariants}
        className="border rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
        style={{
          backgroundColor: 'var(--fc-surface)',
          borderColor: 'var(--fc-danger-border)',
          color: 'var(--fc-text)',
        }}
      >
        <div>
          <h2 className="text-lg font-bold">
            {COPY.settings.dangerTitle}
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--fc-muted)' }}>
            {COPY.settings.clearPrompt}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="min-h-[48px] px-4 py-2 border rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors"
          style={{
            backgroundColor: 'var(--fc-danger-bg)',
            borderColor: 'var(--fc-danger-border)',
            color: 'var(--fc-danger)',
          }}
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete all saved trips and receipts</span>
        </button>
      </motion.section>

      <ConfirmDialog
        open={confirmClearOpen}
        title={COPY.settings.clearConfirmTitle}
        body={COPY.settings.clearPrompt}
        confirmLabel={COPY.settings.clearConfirm}
        cancelLabel={COPY.settings.clearCancel}
        onConfirm={() => {
          setConfirmClearOpen(false);
          onClearAllData();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />

      <ConfirmDialog
        open={confirmSignOutOpen}
        title={COPY.auth.signOutConfirmTitle}
        body={COPY.auth.signOutConfirmBody}
        confirmLabel={COPY.auth.signOutConfirmYes}
        cancelLabel={COPY.auth.signOutConfirmNo}
        destructive={false}
        onConfirm={() => {
          setConfirmSignOutOpen(false);
          void onSignOut();
        }}
        onCancel={() => setConfirmSignOutOpen(false)}
      />

      {/* Delete Account & Data Confirmation Modal */}
      {confirmDeleteAccountOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div
            className="w-full max-w-md border rounded-2xl p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-danger-border)',
              color: 'var(--fc-text)',
            }}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--fc-danger-bg)',
                  color: 'var(--fc-danger)',
                }}
              >
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 id="delete-account-title" className="text-lg font-bold">
                  {COPY.auth.deleteAccountConfirmTitle}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
                  {COPY.auth.deleteAccountConfirmBody}
                </p>
              </div>
            </div>

            {hasPasswordProvider && (
              <div>
                <label
                  htmlFor="delete-confirm-password"
                  className="block text-sm font-bold mb-1"
                >
                  Current password (required for safety)
                </label>
                <input
                  id="delete-confirm-password"
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password to confirm"
                  className="w-full min-h-[48px] px-3.5 py-2 border rounded-xl text-base"
                  style={inputStyle}
                />
              </div>
            )}

            {deleteError && (
              <div
                role="alert"
                className="p-3 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--fc-danger-bg)',
                  borderColor: 'var(--fc-danger-border)',
                  color: 'var(--fc-danger)',
                }}
              >
                {deleteError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => {
                  setConfirmDeleteAccountOpen(false);
                  setDeleteError(null);
                }}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                {COPY.auth.deleteAccountConfirmNo}
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => void handleDeleteAccountConfirm()}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {deletingAccount && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>{COPY.auth.deleteAccountConfirmYes}</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add / Edit Traveler Pass Modal */}
      {editingPassIdx !== null && draftTraveler && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="traveler-pass-modal-title"
        >
          <form
            onSubmit={handleSavePassDraft}
            className="w-full max-w-lg border rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 my-8"
            style={{
              backgroundColor: 'var(--fc-surface)',
              borderColor: 'var(--fc-border)',
              color: 'var(--fc-text)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="traveler-pass-modal-title" className="text-xl font-bold">
                {editingPassIdx === 'new' ? 'Add family traveler pass' : 'Edit traveler pass'}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setEditingPassIdx(null);
                  setDraftTraveler(null);
                }}
                className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--fc-surface-alt)',
                  borderColor: 'var(--fc-border)',
                  color: 'var(--fc-text)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--fc-muted)' }}>
              Save traveler preferences for 1-tap booking. Never enter full card numbers or passport/government ID numbers here.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tp-name" className="block text-xs font-bold mb-1">
                  Full name (as on ID)
                </label>
                <input
                  id="tp-name"
                  type="text"
                  required
                  value={draftTraveler.fullName}
                  onChange={(e) =>
                    setDraftTraveler({ ...draftTraveler, fullName: e.target.value })
                  }
                  placeholder="For example, Asha Kulkarni"
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="tp-relation" className="block text-xs font-bold mb-1">
                  Label (Self, Spouse, Parent)
                </label>
                <input
                  id="tp-relation"
                  type="text"
                  value={draftTraveler.relationLabel || ''}
                  onChange={(e) =>
                    setDraftTraveler({ ...draftTraveler, relationLabel: e.target.value })
                  }
                  placeholder="For example, Mother"
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="tp-dob" className="block text-xs font-bold mb-1">
                  Date of birth
                </label>
                <input
                  id="tp-dob"
                  type="date"
                  value={draftTraveler.dateOfBirth || ''}
                  onChange={(e) =>
                    setDraftTraveler({ ...draftTraveler, dateOfBirth: e.target.value })
                  }
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="tp-email" className="block text-xs font-bold mb-1">
                  Email
                </label>
                <input
                  id="tp-email"
                  type="email"
                  value={draftTraveler.email}
                  onChange={(e) =>
                    setDraftTraveler({ ...draftTraveler, email: e.target.value })
                  }
                  placeholder="you@example.com"
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                />
              </div>

              <div>
                <label htmlFor="tp-phone" className="block text-xs font-bold mb-1">
                  Phone
                </label>
                <input
                  id="tp-phone"
                  type="tel"
                  value={draftTraveler.phone}
                  onChange={(e) =>
                    setDraftTraveler({ ...draftTraveler, phone: e.target.value })
                  }
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <AirportSelect
                id="tp-home-airport"
                label="Home airport"
                value={
                  findAirportByIata(draftTraveler.homeAirportIata || homeAirport.iata) ||
                  homeAirport
                }
                onChange={(ap) =>
                  setDraftTraveler({ ...draftTraveler, homeAirportIata: ap.iata })
                }
              />
              <AirportSelect
                id="tp-usual-from"
                label="Usual from"
                value={
                  findAirportByIata(
                    draftTraveler.usualOriginIata ||
                      draftTraveler.homeAirportIata ||
                      homeAirport.iata
                  ) || homeAirport
                }
                onChange={(ap) =>
                  setDraftTraveler({ ...draftTraveler, usualOriginIata: ap.iata })
                }
              />
              <AirportSelect
                id="tp-usual-to"
                label="Usual to"
                value={
                  findAirportByIata(
                    draftTraveler.usualDestinationIata ||
                      buildDefaultDestinationForHome(homeAirport.iata)
                  ) || findAirportByIata('BLR')!
                }
                onChange={(ap) =>
                  setDraftTraveler({ ...draftTraveler, usualDestinationIata: ap.iata })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="tp-seat" className="block text-xs font-bold mb-1">
                  Seat preference
                </label>
                <select
                  id="tp-seat"
                  value={draftTraveler.seatPreference}
                  onChange={(e) =>
                    setDraftTraveler({
                      ...draftTraveler,
                      seatPreference: e.target.value as SeatPreference,
                    })
                  }
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                >
                  {SEAT_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tp-meal" className="block text-xs font-bold mb-1">
                  Meal preference
                </label>
                <select
                  id="tp-meal"
                  value={draftTraveler.mealPreference || 'standard'}
                  onChange={(e) =>
                    setDraftTraveler({
                      ...draftTraveler,
                      mealPreference: e.target.value as MealPreference,
                    })
                  }
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                >
                  {MEAL_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tp-bag" className="block text-xs font-bold mb-1">
                  Bag preference
                </label>
                <select
                  id="tp-bag"
                  value={draftTraveler.bagPreference}
                  onChange={(e) =>
                    setDraftTraveler({
                      ...draftTraveler,
                      bagPreference: e.target.value as BagPreference,
                    })
                  }
                  className="w-full min-h-[48px] px-3 py-2 border rounded-xl text-sm"
                  style={inputStyle}
                >
                  {BAG_PREFERENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {draftError && (
              <div
                role="alert"
                className="p-3 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--fc-danger-bg)',
                  borderColor: 'var(--fc-danger-border)',
                  color: 'var(--fc-danger)',
                }}
              >
                {draftError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {typeof editingPassIdx === 'number' && travelerPasses.length > 1 ? (
                <button
                  type="button"
                  onClick={() => handleDeletePass(editingPassIdx)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--fc-danger-bg)',
                    borderColor: 'var(--fc-danger-border)',
                    color: 'var(--fc-danger)',
                  }}
                >
                  Remove pass
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPassIdx(null);
                    setDraftTraveler(null);
                  }}
                  className="min-h-[48px] px-4 py-2 rounded-xl border text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--fc-surface-alt)',
                    borderColor: 'var(--fc-border)',
                    color: 'var(--fc-text)',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 py-2 rounded-xl text-sm font-bold"
                  style={{
                    backgroundColor: 'var(--fc-primary)',
                    color: 'var(--fc-primary-fg)',
                  }}
                >
                  Save pass
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
};
