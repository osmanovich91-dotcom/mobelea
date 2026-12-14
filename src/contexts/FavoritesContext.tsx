import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { useI18n } from './I18nContext';
import { addFavorite, listFavoriteIds, removeFavorite } from '../services/favorites';
import { errorKey } from '../utils/errors';

interface FavValue {
  isFavorite: (adId: string) => boolean;
  toggle: (adId: string) => Promise<void>;
  count: number;
}

const FavContext = createContext<FavValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      setIds(new Set());
      return;
    }
    listFavoriteIds(user.id).then((list) => setIds(new Set(list))).catch(() => undefined);
  }, [user]);

  const toggle = useCallback(
    async (adId: string) => {
      if (!user) {
        navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
        return;
      }
      const had = ids.has(adId);
      setIds((s) => {
        const n = new Set(s);
        if (had) n.delete(adId);
        else n.add(adId);
        return n;
      });
      try {
        if (had) await removeFavorite(user.id, adId);
        else await addFavorite(user.id, adId);
      } catch (e) {
        setIds((s) => {
          const n = new Set(s);
          if (had) n.add(adId);
          else n.delete(adId);
          return n;
        });
        notify(t(errorKey(e)), 'error');
      }
    },
    [user, ids, navigate, location.pathname, notify, t],
  );

  const value = useMemo(() => ({ isFavorite: (id: string) => ids.has(id), toggle, count: ids.size }), [ids, toggle]);
  return <FavContext.Provider value={value}>{children}</FavContext.Provider>;
}

export function useFavorites(): FavValue {
  const ctx = useContext(FavContext);
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider');
  return ctx;
}
