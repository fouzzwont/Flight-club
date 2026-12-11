import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { searchAirports } from '../data/airports';
import { Airport } from '../types/flightClub';

interface AirportSelectProps {
  label: string;
  value: Airport;
  onChange: (airport: Airport) => void;
  id?: string;
}

export const AirportSelect: React.FC<AirportSelectProps> = ({
  label,
  value,
  onChange,
  id,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const results = searchAirports(query);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-[var(--fc-text)] mb-1.5"
      >
        {label}
      </label>
      <button
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setQuery('');
        }}
        className="w-full min-h-[48px] px-3.5 py-2.5 bg-[var(--fc-surface-alt)] border border-[var(--fc-border)] rounded-xl text-left flex items-center justify-between gap-2 hover:border-[var(--fc-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fc-primary)]"
      >
        <span className="truncate text-sm text-[var(--fc-text)]">
          <span className="font-mono font-bold text-[var(--fc-primary)] mr-2">
            {value.iata}
          </span>
          <span className="text-[var(--fc-muted)]">
            {value.city} · {value.name}
          </span>
        </span>
        <ChevronDown className="w-4 h-4 text-[var(--fc-muted)] shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-[var(--fc-surface)] border border-[var(--fc-border)] rounded-xl shadow-2xl overflow-hidden">
          <div className="p-2.5 border-b border-[var(--fc-border)] flex items-center gap-2 bg-[var(--fc-surface-alt)]">
            <Search className="w-4 h-4 text-[var(--fc-muted)] shrink-0" aria-hidden="true" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a city or 3-letter airport code..."
              className="w-full min-h-[36px] bg-transparent text-sm text-[var(--fc-text)] placeholder:text-[var(--fc-muted)] focus:outline-none"
            />
          </div>
          <ul className="max-h-60 overflow-y-auto divide-y divide-[var(--fc-border)]">
            {results.length === 0 ? (
              <li className="px-3.5 py-3 text-sm text-[var(--fc-muted)]">
                No matching airport found in our list.
              </li>
            ) : (
              results.map((airport) => (
                <li key={airport.iata}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(airport);
                      setOpen(false);
                    }}
                    className={`w-full min-h-[48px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[var(--fc-surface-alt)] transition-colors ${
                      airport.iata === value.iata
                        ? 'bg-[var(--fc-tint-bg)] font-semibold'
                        : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm text-[var(--fc-text)] truncate">
                        <span className="font-mono font-bold text-[var(--fc-primary)] mr-2">
                          {airport.iata}
                        </span>
                        {airport.city}
                      </div>
                      <div className="text-xs text-[var(--fc-muted)] truncate">
                        {airport.name}, {airport.country}
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[var(--fc-muted)] shrink-0">
                      {airport.region}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

