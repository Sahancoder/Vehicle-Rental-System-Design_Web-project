import React, { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

export function ContactPage() {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast('Support inquiry recorded for demonstration. Our team will respond shortly.', 'success');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10">
        <h1 className="text-3xl font-extrabold text-navy-900">Contact &amp; Support</h1>
        <p className="mt-2 text-sm text-slate-600">
          Reach our Colombo &amp; Belihuloya support desks for booking assistance, corporate
          rentals, or roadside support.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          {[
            { icon: Phone, title: '24/7 Hotline', detail: '+94 11 245 8900 / +94 77 412 8890' },
            { icon: Mail, title: 'Support Email', detail: 'support@drivego.lk' },
            {
              icon: MapPin,
              title: 'Head Office & Campus Hub',
              detail: 'Colombo 03 & Belihuloya (Sabaragamuwa University Junction)',
            },
            { icon: Clock, title: 'Operating Hours', detail: 'Daily 06:00 – 22:00 (Asia/Colombo)' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="card flex items-start gap-4 p-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-navy-900">{item.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 p-6 lg:col-span-7">
          <h2 className="text-lg font-bold text-navy-900">Send a Message</h2>
          <div>
            <label className="label">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label">How can we help?</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <button type="submit" className="btn-primary">
            <Send className="h-4 w-4" />
            Send Inquiry
          </button>
        </form>
      </div>
    </div>
  );
}
