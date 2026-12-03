import React from 'react';
import { Link } from 'react-router-dom';
import { Users, Fuel, Settings2, ArrowRight } from 'lucide-react';
import { formatLkr, type VehicleDto } from '@drivego/shared';
import { StatusBadge } from './UiPrimitives';

export function VehicleCard({ vehicle }: { vehicle: VehicleDto }) {
  return (
    <div className="card group flex flex-col overflow-hidden transition hover:border-brand-300 hover:shadow-md">
      <div className="relative h-48 overflow-hidden bg-slate-100">
        <img
          src={vehicle.imageUrl}
          alt={`${vehicle.brand} ${vehicle.model}`}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute left-3 top-3">
          <StatusBadge status={vehicle.status} />
        </div>
        {vehicle.category && (
          <div className="absolute bottom-3 left-3 rounded-md bg-navy-950/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {vehicle.category.name}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-navy-900">
              {vehicle.brand} {vehicle.model}
            </h3>
            <p className="text-xs text-slate-500">
              {vehicle.year} • {vehicle.registrationNumber}
            </p>
          </div>
          <div className="text-right">
            <p className="text-base font-extrabold text-brand-700">{formatLkr(vehicle.dailyRate)}</p>
            <p className="text-[11px] text-slate-500">per day</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-100 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-1 truncate">
            <Settings2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{vehicle.transmission === 'AUTOMATIC' ? 'Auto' : 'Manual'}</span>
          </div>
          <div className="flex items-center gap-1 truncate">
            <Fuel className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{vehicle.fuelType}</span>
          </div>
          <div className="flex items-center gap-1 truncate">
            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{vehicle.seatingCapacity} Seats</span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 pt-1">
          <Link to={`/vehicles/${vehicle.id}`} className="btn-secondary flex-1 py-2 text-xs">
            View Details
          </Link>
          <Link
            to={`/checkout/${vehicle.id}`}
            className="btn-primary flex-1 py-2 text-xs"
          >
            Reserve
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
