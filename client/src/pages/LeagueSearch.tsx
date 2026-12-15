import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Clock, CheckCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { ApiError, apiRequest } from '@/lib/queryClient';
import { isUnauthorizedError } from '@/lib/authUtils';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// API base URL from environment variable - points to Railway backend in production
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const sportBadgeColors: Record<string, string> = {
  hockey: 'bg-primary text-primary-foreground',
};

export default function LeagueSearch() {
  const [search, setSearch] = useState('');
  const [committedSearch, setCommittedSearch] = useState('');
  const [selectedLeague, setSelectedLeague] = useState<any>(null);
  const [joinMessage, setJoinMessage] = useState('');
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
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

  const { data: leagues, isLoading, error } = useQuery({
    queryKey: ['/api/leagues', { sport: 'hockey', search: committedSearch }],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('sport', 'hockey');
      if (committedSearch) params.append('search', committedSearch.trim());
      
      const fullUrl = `${API_BASE_URL}/api/leagues?${params}`;
      const response = await fetch(fullUrl);
      if (!response.ok) {
        throw new Error('Failed to fetch leagues');
      }
      return response.json();
    },
    enabled: committedSearch.trim().length > 0,
  });

  const joinLeagueMutation = useMutation({
    mutationFn: async ({ leagueId, message }: { leagueId: string; message?: string }) => {
      // Trim and validate message
      const trimmedMessage = message?.trim();
      if (trimmedMessage && trimmedMessage.length > 500) {
        throw new Error('Message cannot exceed 500 characters');
      }
      const response = await apiRequest('POST', `/api/leagues/${leagueId}/join`, { 
        message: trimmedMessage || undefined 
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Membership Requested",
        description: "Your request has been sent to the league administrators",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/leagues'] });
      setSelectedLeague(null);
      setJoinMessage('');
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Redirecting to login...",
          variant: "destructive",
        });
        setTimeout(() => {
          navigate('/');
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to request membership",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="min-h-screen flex flex-col pb-24" data-testid="league-search-page">
      {/* Header */}
      <div className="p-6 pt-12">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Find Your League</h1>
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
            placeholder="League name, location, ID, or team code"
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
      
      {/* League List */}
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
            // No search performed yet - show initial message
            <div className="text-center py-12" data-testid="initial-search-message">
              <Search className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Search for Leagues</h3>
              <p className="text-muted-foreground">
                Enter a league name, location, ID, or a 6-character team code
              </p>
            </div>
          )
        ) : isLoading ? (
          inviteTeam ? null : (
            // Searching - show loading state
            <div className="space-y-4" data-testid="loading-leagues">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-card rounded-xl border border-[hsl(var(--hairline))] shadow-[var(--elev-rest)] p-4 animate-pulse">
                  <div className="h-20 bg-muted rounded"></div>
                </div>
              ))}
            </div>
          )
        ) : leagues && leagues.length > 0 ? (
          // Search results found - show leagues
          <div className="space-y-4">
            {leagues.map((league: any) => (
              <div key={league.id} className="bg-card rounded-xl border border-[hsl(var(--hairline))] shadow-[var(--elev-rest)] p-4" data-testid={`card-league-${league.id}`}>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-lg" data-testid={`text-league-name-${league.id}`}>
                      {league.name}
                    </h3>
                    <p className="text-muted-foreground text-sm" data-testid={`text-league-location-${league.id}`}>
                      {league.location} • {league.maxTeams} teams max
                    </p>
                  </div>
                  <span 
                    className={`tier-badge text-xs px-2 py-1 rounded-full font-semibold ${
                      sportBadgeColors[league.sport] || 'bg-secondary text-secondary-foreground'
                    }`}
                    data-testid={`badge-sport-${league.id}`}
                  >
                    {league.sport.toUpperCase()}
                  </span>
                </div>
                {league.description && (
                  <p className="text-sm text-muted-foreground mb-4" data-testid={`text-league-description-${league.id}`}>
                    {league.description}
                  </p>
                )}
                <div className="flex justify-between items-center">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Season:</span>
                    <span className="ml-1" data-testid={`text-league-season-${league.id}`}>
                      {league.season || 'Active'}
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedLeague(league)}
                    disabled={joinLeagueMutation.isPending}
                    className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm disabled:opacity-50"
                    data-testid={`button-join-league-${league.id}`}
                  >
                    {joinLeagueMutation.isPending ? 'Requesting...' : 'Request to Join'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : inviteTeam || isInviteLoading ? null : (
          // Search performed but no results found
          <div className="text-center py-12" data-testid="empty-leagues">
            <Search className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">No leagues found</p>
            <p className="text-sm text-muted-foreground mt-2">Try adjusting your search or sport filter</p>
          </div>
        )}
      </div>

      {/* Join League Dialog with Message */}
      <AlertDialog open={!!selectedLeague} onOpenChange={(open) => {
        if (!open) {
          setSelectedLeague(null);
          setJoinMessage('');
        }
      }}>
        <AlertDialogContent data-testid="dialog-join-league">
          <AlertDialogHeader>
            <AlertDialogTitle>Request to Join League</AlertDialogTitle>
            <AlertDialogDescription>
              You're requesting to join <strong>{selectedLeague?.name}</strong>. You can include an optional message to introduce yourself to the league administrators.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="my-4">
            <label className="block text-sm font-medium mb-2">Message (Optional)</label>
            <textarea
              value={joinMessage}
              onChange={(e) => setJoinMessage(e.target.value)}
              placeholder="e.g., Hi! I'm an experienced player looking to join a competitive league..."
              className="w-full p-3 bg-background border border-[hsl(var(--hairline))] shadow-[var(--elev-inset)] rounded-lg focus:outline-none focus:ring-2 focus:ring-primary min-h-[100px]"
              maxLength={500}
              data-testid="textarea-join-message"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {joinMessage.length}/500 characters
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-join">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (selectedLeague) {
                  joinLeagueMutation.mutate({ 
                    leagueId: selectedLeague.id, 
                    message: joinMessage.trim() || undefined 
                  });
                }
              }}
              disabled={joinLeagueMutation.isPending}
              data-testid="button-confirm-join"
            >
              {joinLeagueMutation.isPending ? 'Sending...' : 'Send Request'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
