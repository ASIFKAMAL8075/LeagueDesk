import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="kpl-panel p-8 md:p-10 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded bg-[#111722] border border-[#263142] flex items-center justify-center text-[#9CA3AF] mb-4">
      <Icon className="w-6 h-6" />
    </div>
    <h3 className="font-display text-xl font-bold uppercase text-white">{title}</h3>
    <p className="mt-2 text-sm text-[#9CA3AF] max-w-md">{description}</p>
    {action ? <div className="mt-5">{action}</div> : null}
  </div>
);
