import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#1C1F24] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E52D27]"
      >
        <Download className="h-4 w-4 text-[#E52D27]" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#1C1F24] px-4 py-2 text-sm font-medium text-[#F4F4F5] transition-colors hover:bg-[#262A31] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-[#E52D27]" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#131518] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#F4F4F5]">
                  Install on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9CA3AF] hover:bg-white/5 hover:text-white"
                  aria-label="Close instructions"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF]">
                1. Tap the <strong className="text-[#F4F4F5]">Share</strong> button in Safari’s toolbar.
                <br />
                2. Scroll down and tap <strong className="text-[#F4F4F5]">Add to Home Screen</strong>.
                <br />
                3. Launch from your Home Screen for full offline caching and lock-screen playback.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-lg bg-[#1C1F24] py-2.5 text-sm font-medium text-[#F4F4F5] hover:bg-[#262A31]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
