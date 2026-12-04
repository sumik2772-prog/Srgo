import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  UserPlus,
} from 'lucide-react';
import { SrgoLogo } from './SrgoLogo';
import { getCopy } from '../i18n/translations';
import { COLOR_THEMES } from '../lib/themes';
import { api, type AuthResponse } from '../lib/api';
import type {
  AdminRestaurantSummary,
  ColorThemeId,
  Language,
  PlatformSubscriptionConfig,
  SubscriptionPaymentRecord,
  ThemeMode,
} from '../types';

type AuthTab = 'otp' | 'password' | 'register' | 'admin';

interface AuthScreenProps {
  language: Language;
  themeMode: ThemeMode;
  colorTheme: ColorThemeId;
  onChangeLanguage: (lang: Language) => void;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onChangeColorTheme: (color: ColorThemeId) => void;
  onAuthSuccess: (auth: AuthResponse) => void;
  onAdminAuthSuccess: (data: {
    token: string;
    pricing: PlatformSubscriptionConfig;
    restaurants: AdminRestaurantSummary[];
    payments: SubscriptionPaymentRecord[];
  }) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  themeMode,
  colorTheme,
  onChangeLanguage,
  onChangeThemeMode,
  onChangeColorTheme,
  onAuthSuccess,
  onAdminAuthSuccess,
}) => {
  const t = getCopy(language);
  const [tab, setTab] = useState<AuthTab>('otp');

  // Restaurant Owner form states
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [registerLocation, setRegisterLocation] = useState('');
  const [registerUpiId, setRegisterUpiId] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  // App Owner Admin states
  const [adminConfigured, setAdminConfigured] = useState<boolean>(false);
  const [adminPasscode, setAdminPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => setAdminConfigured(res.configured))
      .catch(() => {});
  }, []);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginPassword({ contact, password });
      onAuthSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (overrideContact?: string, autoFill = false) => {
    const target = (overrideContact ?? contact).trim();
    if (!target) {
      setError(
        language === 'hi'
          ? 'कृपया ईमेल या मोबाइल नंबर दर्ज करें।'
          : 'Enter your email or mobile number.'
      );
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.requestOtp(target);
      setOtpSent(true);
      setPreviewOtp(res.previewOtp);
      if (autoFill) {
        setOtpCode(res.previewOtp);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.verifyOtp(contact, otpCode);
      onAuthSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.register({
        restaurantName,
        ownerName,
        contact,
        password,
        upiId: registerUpiId,
        location: registerLocation,
      });
      onAuthSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoOtp = async () => {
    const demoContact = 'owner@srgo.app';
    setContact(demoContact);
    setTab('otp');
    await handleRequestOtp(demoContact, true);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = adminConfigured
        ? await api.loginAdmin(adminPasscode)
        : await api.claimAdmin(adminPasscode);
      setAdminConfigured(true);
      onAdminAuthSuccess(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 flex flex-col">
      {/* Strict 3-Zone Top Bar — No QR Option on First Page */}
      <header className="w-full border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <SrgoLogo size="md" />

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-300">
            <button
              type="button"
              onClick={() => switchTab('otp')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.tabOtp}
            </button>
            <button
              type="button"
              onClick={() => switchTab('password')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.tabPassword}
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className="hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.tabRegister}
            </button>
          </nav>

          <button
            type="button"
            onClick={() => switchTab('register')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.tabRegister}</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Visual Showcase Column */}
        <section className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 min-h-[320px] lg:min-h-[540px] bg-zinc-900">
          <img
            src="/src/assets/images/srgo_biryani_pot_1796402318633.jpg"
            alt="SRGO Restaurant Dining"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
          <div className="relative lg:absolute lg:inset-x-0 lg:bottom-0 p-6 md:p-8 flex flex-col justify-end h-full text-white space-y-3">
            <h1
              className="font-display text-3xl md:text-4xl font-bold tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              {t.welcomeHeadline}
            </h1>
            <p className="text-sm md:text-base text-zinc-200 max-w-md leading-relaxed">
              {t.authSubtitle}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
              <span>{t.navMenu}</span>
              <span aria-hidden="true">·</span>
              <span>{t.navEvents}</span>
              <span aria-hidden="true">·</span>
              <span>{t.navOrders}</span>
            </div>
          </div>
        </section>

        {/* Right Auth Form Column */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 md:p-8">
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                  {tab === 'admin' ? t.tabAppOwner : t.authTitle}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {tab === 'admin' ? t.adminOnlyNote : t.paywallLockedNote}
                </p>
              </div>
              {tab === 'admin' && (
                <button
                  type="button"
                  onClick={() => switchTab('otp')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.backToOwnerLogin}</span>
                </button>
              )}
            </div>

            {/* Clean 3-Tab Segmented Selector for Restaurant Owners */}
            {tab !== 'admin' && (
              <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => switchTab('otp')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'otp'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{t.tabOtp}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('password')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'password'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t.tabPassword}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'register'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t.tabRegister}</span>
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            {/* OTP Login Form */}
            {tab === 'otp' && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.contactLabel}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder={t.contactPlaceholder}
                      className="flex-1 min-w-0 h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20 dark:focus:ring-zinc-100/20"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleRequestOtp()}
                      className="h-11 px-4 rounded-lg text-xs font-semibold border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {otpSent ? t.resendOtp : t.sendOtp}
                    </button>
                  </div>
                </div>

                {previewOtp && (
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-4 py-3 flex items-center justify-between gap-4">
                    <div className="text-xs text-zinc-600 dark:text-zinc-300">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {t.otpPreviewTitle}:
                      </span>{' '}
                      {t.otpPreviewDesc}
                    </div>
                    <button
                      type="button"
                      onClick={() => setOtpCode(previewOtp)}
                      className="font-mono-num text-sm font-bold px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 cursor-pointer shrink-0"
                    >
                      {previewOtp}
                    </button>
                  </div>
                )}

                {otpSent && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {t.otpLabel}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="w-full h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono-num text-base tracking-widest text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                    />
                  </div>
                )}

                <div className="pt-1 flex flex-col gap-2.5">
                  {otpSent && (
                    <button
                      type="submit"
                      disabled={loading || otpCode.length < 4}
                      className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t.verifyOtpSignIn}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleQuickDemoOtp}
                    className="w-full h-10 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {t.demoHelper}
                  </button>
                </div>
              </form>
            )}

            {/* Password Login Form */}
            {tab === 'password' && (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.contactLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={t.contactPlaceholder}
                    className="w-full h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <span>{t.signInPassword}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* New User Register Form */}
            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {t.restaurantName}
                    </label>
                    <input
                      type="text"
                      required
                      value={restaurantName}
                      onChange={(e) => setRestaurantName(e.target.value)}
                      placeholder="SRGO Bistro"
                      className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {t.ownerName}
                    </label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Rahul Verma"
                      className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.contactLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={t.contactPlaceholder}
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 4 characters"
                    className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {t.locationLabel}
                    </label>
                    <input
                      type="text"
                      value={registerLocation}
                      onChange={(e) => setRegisterLocation(e.target.value)}
                      placeholder={t.locationPlaceholder}
                      className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {t.upiIdLabel}
                    </label>
                    <input
                      type="text"
                      value={registerUpiId}
                      onChange={(e) => setRegisterUpiId(e.target.value)}
                      placeholder={t.upiIdPlaceholder}
                      className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono-num text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <span>{t.createAccount}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* App Owner (Platform Admin) Claim / Login Form */}
            {tab === 'admin' && (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800/50 p-4 space-y-1">
                  <div className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                    {adminConfigured ? t.appOwnerLoginTitle : t.appOwnerClaimTitle}
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {t.appOwnerClaimDesc}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {t.appOwnerPasscodeLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder="••••••"
                    className="w-full h-11 px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || adminPasscode.length < 4}
                  className="w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{adminConfigured ? t.loginAdminBtn : t.claimAdminBtn}</span>
                </button>
              </form>
            )}
          </div>

          {/* Quiet App Owner link + Language/Theme Controls */}
          <div className="mt-6 pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            {tab !== 'admin' && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">{t.adminOnlyNote}</span>
                <button
                  type="button"
                  onClick={() => switchTab('admin')}
                  className="inline-flex items-center gap-1 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer ml-3"
                  style={{ color: 'var(--accent)' }}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t.appOwnerLink}</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    language === 'en'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('hi')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    language === 'hi'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  हिंदी
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onChangeThemeMode(themeMode === 'light' ? 'dark' : 'light')}
                  aria-label={t.themeModeLabel}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {themeMode === 'light' ? (
                    <Moon className="w-3.5 h-3.5" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" />
                  )}
                  <span>{themeMode === 'light' ? t.darkMode : t.lightMode}</span>
                </button>

                <div className="flex items-center gap-1.5" role="group" aria-label={t.colorThemeLabel}>
                  {COLOR_THEMES.map((ct) => (
                    <button
                      key={ct.id}
                      type="button"
                      title={language === 'hi' ? ct.labelHi : ct.labelEn}
                      onClick={() => onChangeColorTheme(ct.id)}
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                        colorTheme === ct.id
                          ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-zinc-100 dark:ring-offset-zinc-900 scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: ct.swatch }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
