import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { useLocation } from 'wouter';
import { ApiError, apiRequest, getImageUrl } from '@/lib/queryClient';
import { normalizeSchoolInviteCode } from '@shared/highSchoolInvitationCode';

interface SchoolInviteTeamMatch {
  teamId: string;
  teamName: string;
  programName: string;
  schoolName: string | null;
  leagueName: string | null;
  leagueType: 'high_school' | 'youth';
  code: string;
}

export default function TeamSearch() {
  const [search, setSearch] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [, navigate] = useLocation();
  const inviteCode = normalizeSchoolInviteCode(search);
  const submitSearch = () => setCommittedSearch(search.trim());

  const { data: inviteTeam, isLoading: isInviteLoading } = useQuery<SchoolInviteTeamMatch | null>({
    queryKey: ['/api/teams/invite-code', inviteCode],
    queryFn: async () => {
      if (!inviteCode) return null;
      try {
        const response = await apiRequest('GET', `/api/teams/invite-code/${encodeURIComponent(inviteCode)}`);
        return response.json();
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(inviteCode),
    retry: false,
  });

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
        {inviteCode && isInviteLoading && (
          <div className="mb-4 bg-card rounded-xl border border-[hsl(var(--hairline))] shadow-[var(--elev-rest)] p-4 animate-pulse" data-testid="loading-invite-team">
            <div className="h-20 bg-muted rounded"></div>
          </div>
        )}
        {inviteTeam && (
          <div className="mb-4 rounded-xl border border-primary/30 bg-card shadow-[var(--elev-rest)] p-4" data-testid="school-invite-code-action">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {inviteTeam.leagueType === 'youth' ? 'Youth Team' : 'High School Team'}
              </span>
              <span className="text-xs font-mono text-muted-foreground">Code: {inviteTeam.code}</span>
            </div>
            <h3 className="font-semibold text-lg">{inviteTeam.teamName}</h3>
            <p className="text-sm text-muted-foreground mt-0.5">
              {inviteTeam.schoolName ? `${inviteTeam.schoolName} · ` : ''}{inviteTeam.programName}
            </p>
            {inviteTeam.leagueName && (
              <p className="text-sm text-muted-foreground mt-0.5">League: {inviteTeam.leagueName}</p>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              Coach or league approval is required before team access is granted.
            </p>
            <button
              type="button"
              className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              onClick={() => navigate(`/high-school/onboarding?inviteCode=${encodeURIComponent(inviteTeam.code)}`)}
            >
              Request to Join with Code {inviteTeam.code}
            </button>
          </div>
        )}
        {committedSearch.trim().length === 0 ? (
          inviteTeam || isInviteLoading ? null : (
            <div className="text-center py-12" data-testid="initial-search-message">
              <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Search for Teams</h3>
              <p className="text-muted-foreground">
                Enter a team ID or a 6-character team code and press FIND
              </p>
            </div>
          )
        ) : isLoading ? (
          inviteTeam ? null : (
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
        ) : inviteTeam || isInviteLoading ? null : (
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
