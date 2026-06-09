import { prisma } from './db';

const VERCEL_API_BASE = 'https://api.vercel.com';

export interface VercelProject {
  id: string;
  name: string;
  framework: string | null;
  devCommand: string | null;
  buildCommand: string | null;
  installCommand: string | null;
  outputDirectory: string | null;
  publicSource: boolean | null;
  createdAt: number;
  updatedAt: number;
  link?: {
    type: string;
    repo: string;
    repoId: number;
    org?: string;
    gitCredentialId?: string;
  };
}

export interface VercelDeployment {
  id: string;
  uid: string;
  name: string;
  url: string;
  created: number;
  state: 'BUILDING' | 'ERROR' | 'INITIALIZING' | 'QUEUED' | 'READY' | 'CANCELED';
  type: 'LAMBDAS';
  creator: {
    uid: string;
    email?: string;
    username?: string;
  };
  meta?: Record<string, any>;
  target?: string | null;
  aliasError?: {
    code: string;
    message: string;
  } | null;
  aliasAssigned?: number | null;
  inspectorUrl: string | null;
  buildingAt?: number;
  ready?: number;
}

export interface CreateProjectOptions {
  name: string;
  framework?: string;
  buildCommand?: string;
  devCommand?: string;
  installCommand?: string;
  outputDirectory?: string;
  rootDirectory?: string;
  environmentVariables?: Array<{
    key: string;
    value: string;
    type: 'plain' | 'secret' | 'encrypted';
    target: Array<'production' | 'preview' | 'development'>;
  }>;
  gitRepository?: {
    type: 'github' | 'gitlab' | 'bitbucket';
    repo: string;
  };
}

export interface DeploymentOptions {
  name: string;
  files?: Array<{
    file: string;
    data: string;
  }>;
  gitSource?: {
    type: 'github' | 'gitlab' | 'bitbucket';
    repo: string;
    ref?: string;
    repoId?: number;
  };
  projectSettings?: {
    framework?: string;
    buildCommand?: string;
    devCommand?: string;
    installCommand?: string;
    outputDirectory?: string;
    rootDirectory?: string;
  };
  env?: Record<string, string>;
  build?: {
    env?: Record<string, string>;
  };
  target?: 'production' | 'staging';
  meta?: Record<string, string>;
}

export class VercelClient {
  private accessToken: string;
  private teamId?: string;

  constructor(accessToken: string, teamId?: string) {
    this.accessToken = accessToken;
    this.teamId = teamId;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = new URL(endpoint, VERCEL_API_BASE);
    if (this.teamId) {
      url.searchParams.set('teamId', this.teamId);
    }

    const response = await fetch(url.toString(), {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(
        error.error?.message || `Vercel API error: ${response.statusText}`
      );
    }

    return response.json();
  }

  async getUser() {
    return this.request<{
      user: {
        id: string;
        email: string;
        name: string;
        username: string;
      };
    }>('/v2/user');
  }

  async listProjects() {
    return this.request<{
      projects: VercelProject[];
      pagination: {
        count: number;
        next?: number;
        prev?: number;
      };
    }>('/v9/projects');
  }

  async getProject(projectId: string) {
    return this.request<VercelProject>(`/v9/projects/${projectId}`);
  }

  async createProject(options: CreateProjectOptions) {
    const body: any = {
      name: options.name,
    };

    if (options.framework) {
      body.framework = options.framework;
    }

    if (options.buildCommand) {
      body.buildCommand = options.buildCommand;
    }

    if (options.devCommand) {
      body.devCommand = options.devCommand;
    }

    if (options.installCommand) {
      body.installCommand = options.installCommand;
    }

    if (options.outputDirectory) {
      body.outputDirectory = options.outputDirectory;
    }

    if (options.rootDirectory) {
      body.rootDirectory = options.rootDirectory;
    }

    if (options.environmentVariables && options.environmentVariables.length > 0) {
      body.environmentVariables = options.environmentVariables;
    }

    if (options.gitRepository) {
      body.gitRepository = options.gitRepository;
    }

    return this.request<VercelProject>('/v9/projects', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateProject(projectId: string, updates: Partial<CreateProjectOptions>) {
    const body: any = {};

    if (updates.name) body.name = updates.name;
    if (updates.framework) body.framework = updates.framework;
    if (updates.buildCommand) body.buildCommand = updates.buildCommand;
    if (updates.devCommand) body.devCommand = updates.devCommand;
    if (updates.installCommand) body.installCommand = updates.installCommand;
    if (updates.outputDirectory) body.outputDirectory = updates.outputDirectory;
    if (updates.rootDirectory) body.rootDirectory = updates.rootDirectory;
    if (updates.environmentVariables) body.environmentVariables = updates.environmentVariables;

    return this.request<VercelProject>(`/v9/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  async deleteProject(projectId: string) {
    return this.request<{ status: string }>(`/v9/projects/${projectId}`, {
      method: 'DELETE',
    });
  }

  async createDeployment(options: DeploymentOptions) {
    const body: any = {
      name: options.name,
      target: options.target || 'production',
    };

    if (options.files) {
      body.files = options.files;
    }

    if (options.gitSource) {
      body.gitSource = options.gitSource;
    }

    if (options.projectSettings) {
      body.projectSettings = options.projectSettings;
    }

    if (options.env) {
      body.env = options.env;
    }

    if (options.build) {
      body.build = options.build;
    }

    if (options.meta) {
      body.meta = options.meta;
    }

    return this.request<VercelDeployment>('/v13/deployments', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getDeployment(deploymentId: string) {
    return this.request<VercelDeployment>(`/v13/deployments/${deploymentId}`);
  }

  async listDeployments(projectId?: string) {
    const endpoint = projectId
      ? `/v6/deployments?projectId=${projectId}`
      : '/v6/deployments';

    return this.request<{
      deployments: VercelDeployment[];
      pagination: {
        count: number;
        next?: number;
        prev?: number;
      };
    }>(endpoint);
  }

  async cancelDeployment(deploymentId: string) {
    return this.request<VercelDeployment>(`/v12/deployments/${deploymentId}/cancel`, {
      method: 'PATCH',
    });
  }

  async getDeploymentEvents(deploymentId: string) {
    return this.request<{
      id: string;
      type: string;
      created: number;
      payload: any;
    }[]>(`/v1/deployments/${deploymentId}/events`);
  }

  async linkProjectToGitHub(
    projectId: string,
    gitRepository: {
      type: 'github';
      repo: string;
      repoId: number;
    }
  ) {
    return this.request<VercelProject>(`/v9/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        link: {
          type: gitRepository.type,
          repo: gitRepository.repo,
          repoId: gitRepository.repoId,
        },
      }),
    });
  }

  async unlinkProjectFromGit(projectId: string) {
    return this.request<VercelProject>(`/v9/projects/${projectId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        link: null,
      }),
    });
  }

  async addEnvironmentVariable(
    projectId: string,
    key: string,
    value: string,
    target: Array<'production' | 'preview' | 'development'> = ['production', 'preview', 'development'],
    type: 'plain' | 'secret' | 'encrypted' = 'encrypted'
  ) {
    return this.request<{
      id: string;
      key: string;
      value: string;
      target: string[];
      type: string;
      createdAt: number;
      updatedAt: number;
    }>(`/v9/projects/${projectId}/env`, {
      method: 'POST',
      body: JSON.stringify({
        key,
        value,
        target,
        type,
      }),
    });
  }

  async listEnvironmentVariables(projectId: string) {
    return this.request<{
      envs: Array<{
        id: string;
        key: string;
        value: string;
        target: string[];
        type: string;
        createdAt: number;
        updatedAt: number;
      }>;
    }>(`/v9/projects/${projectId}/env`);
  }

  async deleteEnvironmentVariable(projectId: string, envId: string) {
    return this.request<{ status: string }>(`/v9/projects/${projectId}/env/${envId}`, {
      method: 'DELETE',
    });
  }

  async getDomains(projectId?: string) {
    const endpoint = projectId
      ? `/v9/projects/${projectId}/domains`
      : '/v6/domains';

    return this.request<{
      domains: Array<{
        name: string;
        verified: boolean;
        createdAt: number;
        updatedAt: number;
      }>;
    }>(endpoint);
  }

  async addDomain(projectId: string, domain: string) {
    return this.request<{
      name: string;
      verified: boolean;
      createdAt: number;
      updatedAt: number;
    }>(`/v9/projects/${projectId}/domains`, {
      method: 'POST',
      body: JSON.stringify({ name: domain }),
    });
  }

  async getDeploymentStatus(deploymentId: string): Promise<{
    state: VercelDeployment['state'];
    url?: string;
    readyAt?: number;
    error?: string;
  }> {
    const deployment = await this.getDeployment(deploymentId);
    
    return {
      state: deployment.state,
      url: deployment.state === 'READY' ? `https://${deployment.url}` : undefined,
      readyAt: deployment.ready,
      error: deployment.aliasError?.message,
    };
  }
}

export async function getVercelClientForUser(userId: string): Promise<VercelClient | null> {
  const connection = await prisma.vercelConnection.findUnique({
    where: { userId },
  });

  if (!connection || !connection.accessToken) {
    return null;
  }

  return new VercelClient(connection.accessToken, connection.teamId || undefined);
}

export async function createVercelProject(
  userId: string,
  options: CreateProjectOptions
): Promise<VercelProject> {
  const client = await getVercelClientForUser(userId);
  if (!client) {
    throw new Error('Vercel not connected');
  }

  return client.createProject(options);
}

export async function createVercelDeployment(
  userId: string,
  options: DeploymentOptions
): Promise<VercelDeployment> {
  const client = await getVercelClientForUser(userId);
  if (!client) {
    throw new Error('Vercel not connected');
  }

  return client.createDeployment(options);
}

export async function getVercelDeploymentStatus(
  userId: string,
  deploymentId: string
): Promise<{
  state: VercelDeployment['state'];
  url?: string;
  readyAt?: number;
  error?: string;
}> {
  const client = await getVercelClientForUser(userId);
  if (!client) {
    throw new Error('Vercel not connected');
  }

  return client.getDeploymentStatus(deploymentId);
}