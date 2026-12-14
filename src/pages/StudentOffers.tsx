import { useState, useEffect } from 'react';
import { Briefcase, Check, X, Building2, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';

interface Offer {
  id: string;
  status: string;
  created_at: string;
  employer_id: string;
  jobs: { title: string; company: string; location: string };
  // Profiles is now fetched separately
  employerProfile?: { full_name: string | null; email: string | null };
}

export function StudentOffers() {
  const { user } = useAuth();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    if (user) fetchOffers();
  }, [user]);

  const fetchOffers = async () => {
    try {
      setLoading(true);
      
      // 1. Fetch offers and the related job details
      const { data: offersData, error: offersError } = await supabase
        .from('job_offers')
        .select(`
          id, status, created_at, employer_id,
          jobs ( title, company, location )
        `)
        .eq('student_id', user?.id)
        .order('created_at', { ascending: false });

      if (offersError) throw offersError;

      if (!offersData || offersData.length === 0) {
        setOffers([]);
        return;
      }

      // 2. Get unique employer IDs from the offers
      const employerIds = [...new Set(offersData.map(o => o.employer_id))];

      // 3. Fetch the profiles for those employers
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', employerIds);

      if (profilesError) throw profilesError;

      const profileMap = new Map((profilesData || []).map(p => [p.id, p]));

      // 4. Combine offers with employer profiles
      const enrichedOffers = offersData.map((offer: any) => ({
        ...offer,
        employerProfile: profileMap.get(offer.employer_id) || null
      }));

      setOffers(enrichedOffers);
    } catch (error: any) {
      console.error('Fetch offers error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRespond = async (id: string, newStatus: 'accepted' | 'declined') => {
    if (!confirm(`Are you sure you want to ${newStatus} this offer?`)) return;

    const { error } = await supabase
      .from('job_offers')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      alert(error.message);
      return;
    }
    
    setOffers(prev => prev.map(o => o.id === id ? { ...o, status: newStatus } : o));
    
    if (newStatus === 'accepted') {
      alert('Offer accepted! It has been added to your Applications.');
    }
  };

  const filteredOffers = offers.filter((offer) => {
    const q = search.trim().toLowerCase();
    return (statusFilter === 'All' || offer.status === statusFilter) && (!q || [offer.jobs?.title, offer.jobs?.company, offer.jobs?.location, offer.employerProfile?.full_name, offer.employerProfile?.email, offer.status].some((v) => String(v || '').toLowerCase().includes(q)));
  });

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-800">Job Offers</h1>
            <p className="text-slate-500 mt-1">Review direct offers from employers.</p>
          </div>

          {offers.length > 0 && <div className="mb-5 grid grid-cols-1 sm:grid-cols-[1fr_190px] gap-3">
            <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job, company or employer..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All statuses</option>{Array.from(new Set(offers.map((o) => o.status))).sort().map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}</select>
          </div>}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
          ) : filteredOffers.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <Briefcase className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">{offers.length === 0 ? 'No job offers yet. Keep your profile and skills updated!' : 'No offers match your search or filter.'}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOffers.map(offer => (
                <div key={offer.id} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-800">{offer.jobs?.title}</h3>
                    <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                      <Building2 size={14} /> {offer.jobs?.company} • {offer.jobs?.location}
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      Offered by: {offer.employerProfile?.full_name || offer.employerProfile?.email || 'Unknown Employer'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {offer.status === 'pending' ? (
                      <>
                        <button
                          onClick={() => handleRespond(offer.id, 'declined')}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 transition"
                        >
                          <X size={16} /> Decline
                        </button>
                        <button
                          onClick={() => handleRespond(offer.id, 'accepted')}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white bg-green-600 hover:bg-green-700 transition shadow-sm"
                        >
                          <Check size={16} /> Accept Offer
                        </button>
                      </>
                    ) : (
                      <span className={`px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider ${
                        offer.status === 'accepted' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {offer.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}