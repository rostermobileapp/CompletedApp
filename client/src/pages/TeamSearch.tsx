import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { useLocation } from 'wouter';
import { apiRequest, getImageUrl } from '@/lib/queryClient';
import { normalizeSchoolInviteCode } from '@shared/highSchoolInvitationCode';

export default function TeamSearch() {
  const [search, setSearch] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [, navigate] = useLocation();
  const inviteCode = normalizeSchoolInviteCode(search);
  const submitSearch = () => setCommittedSearch(search.trim());

  const { data: teams, isLoading } = useQuery({
    queryKey: ['/api/teams/search', { search: committedSearch }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (committedSearch) params.append('search', committedSearch);
      
      const response = await apiRequest('GET', `/api/teams/search?${params}`);
      return response.json();
    },
    enabled: committedSearch.trim().length > 0,
  });


  return (
    <div className="min-h-screen flex flex-col pb-24" data-testid="team-search-page">
      {/* Header */}
      <div className="p-6 pt-12">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Find a Team</h1>
          <button 
            onClick={() => navigate('/')}
            className="text-primary text-sm"
            data-testid="button-skip"
          >
            Skip
          </button>
        </div>
        
        {/* Search Bar */}
        <div className="flex gap-2 mb-4">
          <input 
            type="text" 
            placeholder="Team ID or 6-character team code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submitSearch(); }}
            className="flex-1 bg-input border border-border rounded-lg px-4 py-3 text-foreground"
            data-testid="input-search"
          />
          <button
            onClick={submitSearch}
            disabled={!search.trim()}
            className="px-5 py-3 bg-primary text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            data-testid="button-find"
          >
            FIND
          </button>
        </div>
      </div>
      
      {/* Team List */}
      <div className="flex-1 px-6">
        {inviteCode && (
          <div className="mb-4 rounded-xl border border-primary/30 bg-primary/5 p-4" data-testid="school-invite-code-action">
            <p className="text-sm font-medium">High School and Youth team codes do not appear in public search results.</p>
            <p className="mt-1 text-sm text-muted-foreground">Continue with this code to request access to the team. A coach must approve player requests.</p>
            <button type="button" className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground" onClick={() => navigate(`/high-school/onboarding?inviteCode=${encodeURIComponent(inviteCode)}`)}>
              Continue with code {inviteCode}
            </button>
          </div>
        )}
        {committedSearch.trim().length === 0 ? (
          inviteCode ? null : (
            <div className="text-center py-12" data-testid="initial-search-message">
              <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Search for Teams</h3>
              <p className="text-muted-foreground">
                Enter a team ID or a 6-character team code and press FIND
              </p>
            </div>
          )
        ) : isLoading ? (
          inviteCode ? null : (
            <div className="space-y-4" data-testid="loading-teams">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-card rounded-xl border border-[hsl(var(--hairline))] shadow-[var(--elev-rest)] p-4 animate-pulse">
                  <div className="h-20 bg-muted rounded"></div>
                </div>
              ))}
            </div>
          )
        ) : teams && teams.length > 0 ? (
          <div className="space-y-4">
            {teams.map((team: any) => (
              <div key={team.id} className="bg-card rounded-xl border border-[hsl(var(--hairline))] shadow-[var(--elev-rest)] p-4" data-testid={`card-team-${team.id}`}>
                <div className="flex items-start gap-4">
                  {team.logoUrl && (
                    <img 
                      src={getImageUrl(team.logoUrl) || ''} 
                      alt={team.name}
                      className="w-16 h-16 rounded-lg object-cover"
                    />
                  )}
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-1" data-testid={`text-team-name-${team.id}`}>
                      {team.name}
                    </h3>
                    {team.uniqueTeamId && (
                      <p className="text-sm text-muted-foreground font-mono mb-2" data-testid={`text-team-id-${team.id}`}>
                        ID: {team.uniqueTeamId}
                      </p>
                    )}
                    {team.league && (
                      <p className="text-sm text-muted-foreground" data-testid={`text-team-league-${team.id}`}>
                        League: {team.league.name}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : inviteCode ? null : (
          <div className="text-center py-12" data-testid="empty-teams">
            <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No teams found</p>
            <p className="text-sm text-muted-foreground mt-2">Try adjusting your search</p>
          </div>
        )}
      </div>
    </div>
  );
}
