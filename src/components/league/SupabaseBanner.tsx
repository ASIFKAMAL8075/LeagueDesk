import React from 'react';
import { Database } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

export const SupabaseBanner: React.FC = () => {
  if (isSupabaseConfigured) return null;

  return (
    <div className="bg-[#111722] border-b border-[#B7F34A]/40">
      <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[#9CA3AF]">
          <Database className="w-4 h-4 text-[#B7F34A] shrink-0" />
          <span>
            <strong className="text-white uppercase tracking-wider">Database Setup Pending:</strong>{' '}
            Connect Supabase in <code className="text-[#B7F34A]">.env</code> and run{' '}
            <code className="text-white">supabase/migrations/</code> to enable live standings,
            fixtures, realtime scoreboard, and admin controls.
          </span>
        </div>
        <span className="text-[#B7F34A] font-mono">See SUPABASE_SETUP.md</span>
      </div>
    </div>
  );
};
