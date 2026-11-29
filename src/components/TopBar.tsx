import React from 'react';
import { Plus } from 'lucide-react';

export type AppSection = 'discover' | 'vault' | 'lock-player' | 'storage';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onOpenAddModal: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'discover', label: 'Discover' },
  { id: 'vault', label: 'Local Vault' },
  { id: 'lock-player', label: 'Lock Player' },
  { id: 'storage', label: 'Cache Storage' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onOpenAddModal,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0C0E]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectSection('discover')}
          className="font-display text-xl font-bold tracking-tight text-[#F4F4F5] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E52D27] rounded-md"
        >
          TubeCache
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E52D27] rounded-sm ${
                  isActive ? 'text-[#F4F4F5]' : 'text-[#9CA3AF] hover:text-[#F4F4F5]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#E52D27]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E52D27] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#cc241f] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Video</span>
          </button>
        </div>
      </div>
    </header>
  );
};
