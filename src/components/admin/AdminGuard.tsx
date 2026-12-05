import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';

export const AdminGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080B10] flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3">
          <SkeletonBlock className="h-10 w-48 mx-auto" />
          <SkeletonBlock className="h-64" />
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return <AdminLoginPage />;
  }

  return <>{children}</>;
};
