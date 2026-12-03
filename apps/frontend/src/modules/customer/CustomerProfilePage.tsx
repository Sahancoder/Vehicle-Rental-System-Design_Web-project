import React, { useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

export function CustomerProfilePage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/auth/profile', {
        method: 'PATCH',
        body: { fullName, phone },
      });
      await refreshUser();
      toast('Profile updated successfully.', 'success');
    } catch (err: any) {
      toast(err?.message || 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await apiRequest('/auth/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      toast('Password updated successfully.', 'success');
    } catch (err: any) {
      toast(err?.message || 'Unable to update password.', 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={handleSaveProfile} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold text-navy-900">Personal Information</h2>
        <div>
          <label className="label">Email Address</label>
          <input type="email" value={user?.email || ''} disabled className="input-field" />
        </div>
        <div>
          <label className="label">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <div>
          <label className="label">Phone Number</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <button type="submit" disabled={savingProfile} className="btn-primary">
          <Save className="h-4 w-4" />
          {savingProfile ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      <form onSubmit={handleUpdatePassword} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold text-navy-900">Update Password</h2>
        <div>
          <label className="label">Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input-field"
            required
          />
        </div>
        <div>
          <label className="label">New Password</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="input-field"
            required
            minLength={8}
          />
          <p className="mt-1 text-xs text-slate-500">
            At least 8 characters with uppercase, lowercase, and a number.
          </p>
        </div>
        <button type="submit" disabled={savingPwd} className="btn-navy">
          <KeyRound className="h-4 w-4" />
          {savingPwd ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}
