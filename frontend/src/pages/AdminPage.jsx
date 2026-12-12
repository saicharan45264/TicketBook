import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, PlusCircle, Upload, Image as ImageIcon } from 'lucide-react';
import { eventsApi, resolveAssetUrl } from '../api/client';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
  imageUrl: '',
};

export default function AdminPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function loadEvents() {
    try {
      const data = await eventsApi.listUpcoming();
      setEvents(data.events);
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  async function handleImageFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setFeedback(null);
    try {
      const data = await eventsApi.uploadImage(file);
      setForm((prev) => ({ ...prev, imageUrl: data.imageUrl }));
      setFeedback({ type: 'success', message: 'Event poster image uploaded.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);
    const payload = {
      eventCode: form.eventCode,
      name: form.name,
      venue: form.venue,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
      imageUrl: form.imageUrl || null,
    };

    try {
      if (editingId) {
        await eventsApi.update(editingId, payload);
        setFeedback({ type: 'success', message: 'Event updated successfully.' });
      } else {
        await eventsApi.create(payload);
        setFeedback({ type: 'success', message: 'Event created successfully.' });
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  function startEdit(ev) {
    const dt = new Date(ev.dateTime);
    const localDt = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setEditingId(ev.id);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      dateTime: localDt,
      ticketPrice: String(ev.ticketPrice),
      seatsAvailable: String(ev.seatsAvailable),
      imageUrl: ev.imageUrl || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(id) {
    setFeedback(null);
    try {
      await eventsApi.remove(id);
      setFeedback({ type: 'success', message: 'Event deleted.' });
      loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  async function handleAddSeats(id) {
    const seats = Number(seatInputs[id] || 0);
    if (!seats || seats < 1) {
      setFeedback({ type: 'error', message: 'Enter at least 1 seat to add.' });
      return;
    }
    setFeedback(null);
    try {
      await eventsApi.addSeats(id, seats);
      setSeatInputs((prev) => ({ ...prev, [id]: '' }));
      setFeedback({ type: 'success', message: `Added ${seats} seats.` });
      loadEvents();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Admin Event Management</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Create, update, delete events, upload event posters, and add seat capacity.
        </p>
      </div>

      {feedback && (
        <div
          className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-sm"
        >
          <h2 className="mb-4 text-lg font-bold text-white">
            {editingId ? 'Update Event' : 'Add New Event'}
          </h2>
          <div className="space-y-3">
            <input
              type="text"
              required
              placeholder="Event Code (e.g. CON-2026-05)"
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Event Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Venue"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
            />
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            >
              <option value="movie">Movie</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
            <input
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-200 focus:border-violet-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={0}
                step="0.01"
                placeholder="Price (₹)"
                value={form.ticketPrice}
                onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Seats"
                value={form.seatsAvailable}
                onChange={(e) => setForm({ ...form, seatsAvailable: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <ImageIcon className="h-3.5 w-3.5 text-violet-400" />
                Event Poster Image
              </label>

              {form.imageUrl && (
                <div className="mb-2.5 overflow-hidden rounded-xl border border-zinc-800">
                  <img
                    src={resolveAssetUrl(form.imageUrl)}
                    alt="Event preview"
                    className="h-32 w-full object-cover"
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:border-violet-500 hover:text-white">
                <Upload className="h-4 w-4 text-violet-400" />
                <span>{uploadingImage ? 'Uploading...' : 'Upload Image File'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileChange}
                  disabled={uploadingImage}
                  className="hidden"
                />
              </label>

              <input
                type="text"
                placeholder="Or paste image URL..."
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={uploadingImage}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 py-2.5 text-sm font-semibold text-white transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{editingId ? 'Save Changes' : 'Create Event'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>

        <div className="space-y-4 lg:col-span-2">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  {ev.imageUrl && (
                    <img
                      src={resolveAssetUrl(ev.imageUrl)}
                      alt={ev.name}
                      className="h-16 w-24 shrink-0 rounded-xl border border-zinc-800 object-cover"
                    />
                  )}
                  <div>
                    <span className="font-mono text-xs text-zinc-500">{ev.eventCode}</span>
                    <h3 className="text-lg font-bold text-white">{ev.name}</h3>
                    <p className="text-sm text-zinc-400">
                      {ev.venue} • {new Date(ev.dateTime).toLocaleString()} • ₹
                      {ev.ticketPrice.toFixed(2)} •{' '}
                      <span className="font-semibold text-zinc-200">{ev.seatsAvailable} seats</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => startEdit(ev)}
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(ev.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-zinc-800 pt-3">
                <input
                  type="number"
                  min={1}
                  placeholder="Seats to add"
                  value={seatInputs[ev.id] || ''}
                  onChange={(e) =>
                    setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                  }
                  className="w-36 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleAddSeats(ev.id)}
                  className="inline-flex items-center gap-1 rounded-xl bg-zinc-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Seats
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
