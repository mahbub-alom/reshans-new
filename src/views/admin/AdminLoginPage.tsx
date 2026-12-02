'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { BrandLogo } from '../../components/common/BrandLogo';

interface SixDigitInputProps {
  value: string;
  onChange: (val: string) => void;
  showDigits: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  label: string;
}

const SixDigitInput: React.FC<SixDigitInputProps> = ({
  value,
  onChange,
  showDigits,
  autoFocus = false,
  disabled = false,
  label,
}) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus && inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, [autoFocus]);

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(5, idx));
    inputRefs.current[clamped]?.focus();
  };

  const handleChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    // Handle multi-digit paste/autofill into a single input
    if (clean.length > 1) {
      const merged = [...digits];
      for (let offset = 0; offset < clean.length && index + offset < 6; offset++) {
        merged[index + offset] = clean[offset];
      }
      onChange(merged.join(''));
      focusIndex(Math.min(5, index + clean.length));
      return;
    }

    const next = [...digits];
    next[index] = clean;
    onChange(next.join(''));
    if (index < 5) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        onChange(next.join(''));
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        onChange(next.join(''));
        focusIndex(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      focusIndex(index - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && index < 5) {
      focusIndex(index + 1);
      e.preventDefault();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusIndex(Math.min(5, pasted.length));
  };

  return (
    <div>
      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#141414] mb-2.5 font-satoshi-bold text-center">
        {label}
      </label>
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-[340px] mx-auto">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type={showDigits ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={digit}
            disabled={disabled}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={`${label} digit ${idx + 1}`}
            className={`h-12 sm:h-14 w-full text-center text-lg sm:text-xl font-satoshi-bold rounded-xs border transition-all focus:outline-none ${
              digit
                ? 'border-[#093624] bg-[#F9F295]/20 text-[#093624] shadow-2xs'
                : 'border-[#DCD7D3] bg-[#FAFAFA] text-[#141414]'
            } focus:border-[#093624] focus:bg-white focus:ring-2 focus:ring-[#093624]/15 disabled:opacity-50`}
          />
        ))}
      </div>
    </div>
  );
};

export const AdminLoginPage: React.FC = () => {
  const {
    navigate,
    isAdminAuthenticated,
    adminAuthLoading,
    adminPasscodeConfigured,
    adminPasscodeVerified,
    verifyAdminPasscode,
    loginAdmin,
  } = useShop();

  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [isVerifyingPasscode, setIsVerifyingPasscode] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    if (!adminAuthLoading && isAdminAuthenticated) {
      navigate('/admin');
    }
  }, [adminAuthLoading, isAdminAuthenticated]);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeError(null);

    if (!/^\d{6}$/.test(passcode)) {
      setPasscodeError('Please enter all 6 numeric digits.');
      return;
    }

    if (!adminPasscodeConfigured) {
      if (!/^\d{6}$/.test(confirmPasscode)) {
        setPasscodeError('Please confirm all 6 numeric digits.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setPasscodeError('Passcode and confirmation do not match.');
        return;
      }
    }

    setIsVerifyingPasscode(true);
    const result = await verifyAdminPasscode(
      passcode,
      adminPasscodeConfigured ? undefined : confirmPasscode
    );
    setIsVerifyingPasscode(false);

    if (result.success) {
      setPasscode('');
      setConfirmPasscode('');
    } else {
      setPasscodeError(result.error || 'Invalid security passcode.');
    }
  };

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLoginError('Please enter both administrator email and password.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError(null);
    const result = await loginAdmin(email, password);
    setIsLoggingIn(false);

    if (result.success) {
      navigate('/admin');
    } else {
      setLoginError(result.error || 'Invalid administrator credentials.');
    }
  };

  if (adminAuthLoading) {
    return (
      <div className="min-h-screen bg-[#071F15] flex flex-col items-center justify-center p-6 text-center font-satoshi">
        <Loader2 size={32} className="animate-spin text-[#F9F295] mb-4" />
        <p className="text-sm font-semibold text-white/90">Checking administrator authorization...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#071F15] flex flex-col items-center justify-center p-4 sm:p-6 font-satoshi relative overflow-hidden">
      {/* Subtle architectural background accent */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(249,242,149,0.08),transparent_55%)] pointer-events-none" />

      <div className="w-full max-w-[460px] relative z-10">
     
        

        {/* Main Card */}
        <div className="bg-white rounded-xs shadow-2xl border border-white/10 overflow-hidden">
          {!adminPasscodeVerified ? (
            /* STEP 1: 6-DIGIT PASSCODE GATE (SET IF NOT IN DB, OTHERWISE VERIFY) */
            <div className="p-7 sm:p-9">
              <div className="text-center mb-6">
              <div className="mb-4">
            <BrandLogo />
          </div>
                <h1 className="text-xl sm:text-2xl font-bold font-satoshi-bold text-[#141414]">
                  {adminPasscodeConfigured ? 'Enter 6-Digit Passcode' : 'Set 6-Digit Passcode'}
                </h1>
                <p className="text-xs text-[#6D6868] mt-1.5 leading-relaxed max-w-xs mx-auto">
                  {adminPasscodeConfigured
                    ? 'Enter your 6-digit security passcode to admin login.'
                    : 'Create a 6-digit passcode to protect admin access.'}
                </p>
              </div>

              {passcodeError && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-satoshi-bold text-center rounded-xs">
                  {passcodeError}
                </div>
              )}

              <form onSubmit={handlePasscodeSubmit} className="space-y-5">
                <SixDigitInput
                  label={adminPasscodeConfigured ? '6-Digit Security Passcode' : 'New 6-Digit Passcode'}
                  value={passcode}
                  onChange={setPasscode}
                  showDigits={showPasscode}
                  autoFocus
                  disabled={isVerifyingPasscode}
                />

                {!adminPasscodeConfigured && (
                  <SixDigitInput
                    label="Confirm 6-Digit Passcode"
                    value={confirmPasscode}
                    onChange={setConfirmPasscode}
                    showDigits={showPasscode}
                    disabled={isVerifyingPasscode}
                  />
                )}

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowPasscode(!showPasscode)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#6D6868] hover:text-[#093624] font-satoshi-med cursor-pointer transition-colors"
                  >
                    {showPasscode ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPasscode ? 'Hide Digits' : 'Show Digits'}</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={
                    isVerifyingPasscode ||
                    passcode.length !== 6 ||
                    (!adminPasscodeConfigured && confirmPasscode.length !== 6)
                  }
                  className="w-full h-12 bg-[#093624] hover:bg-[#052216] text-[#F9F295] font-satoshi-bold text-xs uppercase tracking-widest rounded-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                >
                  {isVerifyingPasscode ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>{adminPasscodeConfigured ? 'Verifying...' : 'Saving Passcode...'}</span>
                    </>
                  ) : (
                    <>
                      {adminPasscodeConfigured ? <KeyRound size={15} /> : <CheckCircle2 size={15} />}
                      <span>
                        {adminPasscodeConfigured ? 'Verify & Continue' : 'Set Passcode & Continue'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            /* STEP 2: DEDICATED ADMIN LOGIN FORM */
            <div className="p-7 sm:p-9">
              <div className="text-center mb-6">
               <div className=" mb-4">
            <BrandLogo />
          </div>
                <h1 className="text-xl sm:text-2xl font-bold font-satoshi-bold text-[#141414]">
                  Admin Sign In
                </h1>
                <p className="text-xs text-[#6D6868] mt-1">
                  Sign in with your dedicated admin credentials.
                </p>
              </div>

              {loginError && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-satoshi-bold text-center rounded-xs">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#141414] mb-2 font-satoshi-bold">
                    Admin Email
                  </label>
                  <div className="relative">
                    <Mail
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@reshans.com"
                      autoFocus
                      required
                      className="w-full h-12 bg-[#FAFAFA] border border-[#E0DCD9] pl-10 pr-4 text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:border-[#093624] focus:bg-white transition-colors rounded-xs font-satoshi"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#141414] mb-2 font-satoshi-bold">
                    Password
                  </label>
                  <div className="relative">
                    <Lock
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                    />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      required
                      className="w-full h-12 bg-[#FAFAFA] border border-[#E0DCD9] pl-10 pr-11 text-sm text-[#141414] placeholder:text-gray-400 focus:outline-none focus:border-[#093624] focus:bg-white transition-colors rounded-xs font-satoshi"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-[#093624] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full h-12 bg-[#093624] hover:bg-[#052216] text-[#F9F295] font-satoshi-bold text-xs uppercase tracking-widest rounded-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm mt-2"
                >
                  {isLoggingIn ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <span>Access Admin</span>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Footer link back to Storefront */}
          <div className="px-7 py-4 bg-[#FAFAFA] border-t border-gray-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-[#6D6868] hover:text-[#093624] font-satoshi-med transition-colors cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Return to Storefront</span>
            </button>
           
          </div>
        </div>
      </div>
    </div>
  );
};
