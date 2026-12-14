import { useState, type FormEvent } from 'react';
import { hashPassword, type UserRecord } from '../../auth/auth';

type Props = { me: UserRecord; onSave: (u: UserRecord) => void; notify: (m: string) => void };

export default function MyProfile({ me, onSave, notify }: Props) {
  const [form, setForm] = useState({ name: me.name || '', businessName: me.businessName || '', city: me.city || '', current: '', password: '' });
  const field = (key: keyof typeof form, label: string, type = 'text') => (
    <label>{label}<input type={type} required={key === 'name'} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
  );
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const { current, password, businessName, city, name } = form;
    if (password && (await hashPassword(current)) !== me.passwordHash) return notify('A valid current password is required');
    if (password && password.length < 8) return notify('A valid password needs 8 characters');
    const business = me.role === 'Administrator' ? { businessName, city } : {};
    onSave({ ...me, ...business, name: name.trim(), passwordHash: password ? await hashPassword(password) : me.passwordHash });
    setForm({ ...form, current: '', password: '' });
    notify('Profile saved successfully');
  };
  return (
    <form className="sa-card sa-form" onSubmit={submit}>
      <h3>Edit profile</h3>
      {field('name', 'Your name')}
      {me.role === 'Administrator' && field('businessName', 'Business name')}
      {me.role === 'Administrator' && field('city', 'City')}
      {field('current', 'Current password', 'password')}
      {field('password', 'New password', 'password')}
      <button type="submit" className="primary-btn">Save profile</button>
    </form>
  );
}