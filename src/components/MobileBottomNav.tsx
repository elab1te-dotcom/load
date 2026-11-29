import React from 'react';
import { Compass, FolderCheck, HardDrive, Lock } from 'lucide-react';
import type { AppSection } from './TopBar';

interface MobileBottomNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
}

const TABS: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'vault', label: 'Vault', icon: FolderCheck },
  { id: 'lock-player', label: 'Lock Play', icon: Lock },
  { id: 'storage', label: 'Storage', icon: HardDrive },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  onSelectSection,
}) => {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 items-center border-t border-white/[0.08] bg-[#0B0C0E]/95 backdrop-blur-md md:hidden"
      aria-label="Mobile navigation"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeSection === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectSection(tab.id)}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 transition-colors ${
              isActive ? 'text-[#E52D27]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
