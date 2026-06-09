'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Loader2, CheckCircle2, XCircle, ExternalLink, AlertCircle, Clock, Rocket, GitBranch } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

type DeploymentState = 
  | 'QUEUED'
  | 'BUILDING' 
  | 'DEPLOYING'
  | 'READY'
  | 'ERROR'
  | 'CANCELED'
  | 'INITIALIZING';

interface DeploymentStatusProps {
  deploymentId: string;
  projectId?: string;
  onComplete?: (deployment: DeploymentData) => void;
  onError?: (error: string) => void;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

interface DeploymentData {
  id: string;
  url: string;
  state: DeploymentState;
  ready: boolean;
  createdAt: number;
  buildingAt?: number;
  readyAt?: number;
  errorMessage?: string;
  errorCode?: string;
  projectId: string;
  target?: 'production' | 'preview';
  aliasAssigned?: boolean;
  aliasError?: string | null;
  creator: {
    uid: string;
    email?: string;
    username?: string;
  };
  meta?: {
    githubCommitMessage?: string;
    githubCommitRef?: string;
    githubCommitSha?: string;
    githubCommitAuthorName?: string;
  };
  name?: string;
  inspectorUrl?: string;
}

interface BuildStep {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  startedAt?: number;
  completedAt?: number;
  duration?: number;
}

export function DeploymentStatus({
  deploymentId,
  projectId,
  onComplete,
  onError,
  autoRefresh = true,
  refreshInterval = 3000,
}: DeploymentStatusProps) {
  const [deployment, setDeployment] = useState<DeploymentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buildSteps, setBuildSteps] = useState<BuildStep[]>([]);
  const [progress, setProgress] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);

  useEffect(() => {
    if (!deploymentId) return;

    const fetchDeploymentStatus = async () => {
      try {
        const response = await fetch(`/api/vercel/deployment/${deploymentId}/status`);
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch deployment status');
        }

        const data: DeploymentData = await response.json();
        setDeployment(data);
        setError(null);
        setLoading(false);

        // Update build steps based on deployment state
        updateBuildSteps(data);

        // Update progress
        updateProgress(data);

        // Call onComplete if deployment is ready
        if (data.state === 'READY' && data.ready) {
          onComplete?.(data);
        }

        // Call onError if deployment failed
        if (data.state === 'ERROR') {
          const errorMsg = data.errorMessage || 'Deployment failed';
          setError(errorMsg);
          onError?.(errorMsg);
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to fetch deployment status';
        setError(errorMsg);
        setLoading(false);
        onError?.(errorMsg);
      }
    };

    // Initial fetch
    fetchDeploymentStatus();

    // Set up polling if autoRefresh is enabled and deployment is not in final state
    let intervalId: NodeJS.Timeout | null = null;
    
    if (autoRefresh) {
      intervalId = setInterval(() => {
        if (deployment && !['READY', 'ERROR', 'CANCELED'].includes(deployment.state)) {
          fetchDeploymentStatus();
        } else if (deployment && ['READY', 'ERROR', 'CANCELED'].includes(deployment.state)) {
          // Stop polling when deployment reaches final state
          if (intervalId) clearInterval(intervalId);
        }
      }, refreshInterval);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [deploymentId, autoRefresh, refreshInterval]);

  // Track elapsed time
  useEffect(() => {
    if (!deployment || deployment.state === 'READY' || deployment.state === 'ERROR' || deployment.state === 'CANCELED') {
      return;
    }

    const startTime = deployment.buildingAt || deployment.createdAt;
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [deployment]);

  const updateBuildSteps = (data: DeploymentData) => {
    const steps: BuildStep[] = [
      {
        id: 'queued',
        name: 'Queued',
        status: data.state === 'QUEUED' ? 'running' : 'completed',
      },
      {
        id: 'building',
        name: 'Building',
        status: 
          data.state === 'BUILDING' ? 'running' :
          data.state === 'QUEUED' || data.state === 'INITIALIZING' ? 'pending' :
          data.state === 'ERROR' ? 'error' : 'completed',
        startedAt: data.buildingAt,
      },
      {
        id: 'deploying',
        name: 'Deploying',
        status:
          data.state === 'DEPLOYING' ? 'running' :
          ['QUEUED', 'BUILDING', 'INITIALIZING'].includes(data.state) ? 'pending' :
          data.state === 'ERROR' ? 'error' : 'completed',
      },
      {
        id: 'ready',
        name: 'Ready',
        status:
          data.state === 'READY' && data.ready ? 'completed' :
          data.state === 'ERROR' ? 'error' : 'pending',
        completedAt: data.readyAt,
      },
    ];

    setBuildSteps(steps);
  };

  const updateProgress = (data: DeploymentData) => {
    switch (data.state) {
      case 'INITIALIZING':
        setProgress(5);
        break;
      case 'QUEUED':
        setProgress(15);
        break;
      case 'BUILDING':
        setProgress(50);
        break;
      case 'DEPLOYING':
        setProgress(80);
        break;
      case 'READY':
        setProgress(100);
        break;
      case 'ERROR':
      case 'CANCELED':
        setProgress(0);
        break;
      default:
        setProgress(0);
    }
  };

  const getStateIcon = (state: DeploymentState) => {
    switch (state) {
      case 'QUEUED':
      case 'INITIALIZING':
        return <Clock className="h-4 w-4" />;
      case 'BUILDING':
      case 'DEPLOYING':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'READY':
        return <CheckCircle2 className="h-4 w-4" />;
      case 'ERROR':
      case 'CANCELED':
        return <XCircle className="h-4 w-4" />;
      default:
        return <AlertCircle className="h-4 w-4" />;
    }
  };

  const getStateBadgeVariant = (state: DeploymentState): 'default' | 'secondary' | 'destructive' | 'outline' => {
    switch (state) {
      case 'READY':
        return 'default';
      case 'BUILDING':
      case 'DEPLOYING':
      case 'QUEUED':
      case 'INITIALIZING':
        return 'secondary';
      case 'ERROR':
      case 'CANCELED':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const formatElapsedTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading && !deployment) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading Deployment Status...</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error && !deployment) {
    return (
      <Alert variant="destructive">
        <XCircle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!deployment) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5" />
              Deployment Status
            </CardTitle>
            <CardDescription className="mt-1">
              {deployment.name || deploymentId}
            </CardDescription>
          </div>
          <Badge variant={getStateBadgeVariant(deployment.state)} className="flex items-center gap-1">
            {getStateIcon(deployment.state)}
            {deployment.state}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Progress Bar */}
        {!['READY', 'ERROR', 'CANCELED'].includes(deployment.state) && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {/* Build Steps */}
        <div className="space-y-3">
          {buildSteps.map((step) => (
            <div key={step.id} className="flex items-center gap-3">
              <div className="flex-shrink-0">
                {step.status === 'completed' && (
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                )}
                {step.status === 'running' && (
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                )}
                {step.status === 'pending' && (
                  <div className="h-5 w-5 rounded-full border-2 border-muted" />
                )}
                {step.status === 'error' && (
                  <XCircle className="h-5 w-5 text-red-600" />
                )}
              </div>
              <div className="flex-1">
                <div className="font-medium">{step.name}</div>
                {step.duration && (
                  <div className="text-xs text-muted-foreground">
                    {step.duration}ms
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Elapsed Time */}
        {!['READY', 'ERROR', 'CANCELED'].includes(deployment.state) && elapsedTime > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Elapsed time: {formatElapsedTime(elapsedTime)}</span>
          </div>
        )}

        {/* Git Information */}
        {deployment.meta && deployment.meta.githubCommitMessage && (
          <div className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <GitBranch className="h-4 w-4" />
              Commit Information
            </div>
            <div className="space-y-1 text-sm">
              <div className="text-muted-foreground">
                {deployment.meta.githubCommitMessage}
              </div>
              {deployment.meta.githubCommitAuthorName && (
                <div className="text-xs text-muted-foreground">
                  by {deployment.meta.githubCommitAuthorName}
                </div>
              )}
              {deployment.meta.githubCommitSha && (
                <div className="font-mono text-xs text-muted-foreground">
                  {deployment.meta.githubCommitSha.substring(0, 7)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error Message */}
        {deployment.state === 'ERROR' && deployment.errorMessage && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertTitle>Deployment Failed</AlertTitle>
            <AlertDescription>
              {deployment.errorMessage}
              {deployment.errorCode && (
                <div className="mt-1 text-xs">Error code: {deployment.errorCode}</div>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Success State */}
        {deployment.state === 'READY' && deployment.ready && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Deployment Successful!</AlertTitle>
            <AlertDescription>
              Your application has been deployed and is now live.
            </AlertDescription>
          </Alert>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {deployment.url && deployment.state === 'READY' && (
            <Button asChild>
              <a href={deployment.url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                Visit Deployment
              </a>
            </Button>
          )}
          {deployment.inspectorUrl && (
            <Button variant="outline" asChild>
              <a href={deployment.inspectorUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                View in Vercel
              </a>
            </Button>
          )}
          {!deployment.inspectorUrl && projectId && (
            <Button variant="outline" asChild>
              <a 
                href={`https://vercel.com/dashboard/deployments/${deploymentId}`} 
                target="_blank" 
                rel="noopener noreferrer"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                View in