import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

interface DeploymentRequest {
  buildId: string;
  projectName: string;
  githubRepo?: string;
  envVars?: Record<string, string>;
  framework?: string;
  buildCommand?: string;
  outputDirectory?: string;
  installCommand?: string;
  rootDirectory?: string;
}

interface VercelDeployment {
  id: string;
  url: string;
  state: string;
  readyState: string;
  inspectorUrl: string;
  createdAt: number;
}

interface VercelProject {
  id: string;
  name: string;
  accountId: string;
  framework: string | null;
  devCommand: string | null;
  buildCommand: string | null;
  installCommand: string | null;
  outputDirectory: string | null;
  createdAt: number;
  updatedAt: number;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: DeploymentRequest = await req.json();
    const { 
      buildId, 
      projectName, 
      githubRepo, 
      envVars = {},
      framework = 'nextjs',
      buildCommand,
      outputDirectory,
      installCommand,
      rootDirectory
    } = body;

    if (!buildId || !projectName) {
      return NextResponse.json(
        { error: 'buildId and projectName are required' },
        { status: 400 }
      );
    }

    // Get Vercel connection
    const vercelConnection = await prisma.connection.findFirst({
      where: {
        userId: session.user.id,
        provider: 'vercel',
        status: 'connected'
      }
    });

    if (!vercelConnection?.accessToken) {
      return NextResponse.json(
        { error: 'Vercel account not connected' },
        { status: 400 }
      );
    }

    // Get build details
    const build = await prisma.build.findUnique({
      where: { id: buildId }
    });

    if (!build) {
      return NextResponse.json(
        { error: 'Build not found' },
        { status: 404 }
      );
    }

    if (build.userId !== session.user.id) {
      return NextResponse.json(
        { error: 'Unauthorized to deploy this build' },
        { status: 403 }
      );
    }

    const vercelToken = vercelConnection.accessToken;
    const vercelTeamId = vercelConnection.metadata?.teamId as string | undefined;

    // Step 1: Check if project exists or create new project
    let project: VercelProject;
    const existingProject = await getVercelProject(vercelToken, projectName, vercelTeamId);

    if (existingProject) {
      project = existingProject;
      
      // Update project configuration
      await updateVercelProject(vercelToken, project.id, {
        framework,
        buildCommand,
        outputDirectory,
        installCommand,
        rootDirectory,
        envVars
      }, vercelTeamId);
    } else {
      // Create new project
      project = await createVercelProject(vercelToken, {
        name: projectName,
        framework,
        buildCommand,
        outputDirectory,
        installCommand,
        rootDirectory,
        gitRepository: githubRepo ? { type: 'github', repo: githubRepo } : undefined
      }, vercelTeamId);

      // Set environment variables
      if (Object.keys(envVars).length > 0) {
        await setEnvironmentVariables(vercelToken, project.id, envVars, vercelTeamId);
      }
    }

    // Step 2: Trigger deployment
    const deployment = await triggerDeployment(vercelToken, {
      name: projectName,
      gitSource: githubRepo ? {
        type: 'github',
        repo: githubRepo,
        ref: 'main'
      } : undefined,
      projectId: project.id,
      target: 'production',
      buildCommand,
      outputDirectory,
      installCommand,
      rootDirectory
    }, vercelTeamId);

    // Step 3: Save deployment record
    const deploymentRecord = await prisma.deployment.create({
      data: {
        userId: session.user.id,
        buildId: buildId,
        projectName: projectName,
        vercelProjectId: project.id,
        vercelDeploymentId: deployment.id,
        deploymentUrl: deployment.url,
        status: deployment.readyState,
        githubRepo: githubRepo,
        envVars: envVars,
        framework: framework,
        metadata: {
          inspectorUrl: deployment.inspectorUrl,
          createdAt: deployment.createdAt
        }
      }
    });

    // Update build status
    await prisma.build.update({
      where: { id: buildId },
      data: {
        status: 'deploying',
        deployedUrl: `https://${deployment.url}`,
        metadata: {
          ...((build.metadata as any) || {}),
          lastDeploymentId: deployment.id,
          vercelProjectId: project.id
        }
      }
    });

    return NextResponse.json({
      success: true,
      deployment: {
        id: deploymentRecord.id,
        vercelDeploymentId: deployment.id,
        url: deployment.url,
        inspectorUrl: deployment.inspectorUrl,
        status: deployment.readyState,
        projectId: project.id,
        projectName: project.name
      }
    });

  } catch (error: any) {
    console.error('Deployment error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to deploy to Vercel',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const deploymentId = searchParams.get('deploymentId');
    const buildId = searchParams.get('buildId');

    if (!deploymentId && !buildId) {
      // Get all deployments for user
      const deployments = await prisma.deployment.findMany({
        where: {
          userId: session.user.id
        },
        orderBy: {
          createdAt: 'desc'
        },
        include: {
          build: {
            select: {
              id: true,
              name: true,
              type: true,
              status: true
            }
          }
        }
      });

      return NextResponse.json({ deployments });
    }

    if (deploymentId) {
      // Get specific deployment status
      const deployment = await prisma.deployment.findUnique({
        where: { id: deploymentId }
      });

      if (!deployment) {
        return NextResponse.json(
          { error: 'Deployment not found' },
          { status: 404 }
        );
      }

      if (deployment.userId !== session.user.id) {
        return NextResponse.json(
          { error: 'Unauthorized' },
          { status: 403 }
        );
      }

      // Get Vercel connection
      const vercelConnection = await prisma.connection.findFirst({
        where: {
          userId: session.user.id,
          provider: 'vercel',
          status: 'connected'
        }
      });

      if (vercelConnection?.accessToken) {
        const vercelTeamId = vercelConnection.metadata?.teamId as string | undefined;
        
        // Fetch latest status from Vercel
        const vercelDeployment = await getVercelDeployment(
          vercelConnection.accessToken,
          deployment.vercelDeploymentId,
          vercelTeamId
        );

        // Update status if changed
        if (vercelDeployment.readyState !== deployment.status) {
          await prisma.deployment.update({
            where: { id: deploymentId },
            data: { status: vercelDeployment.readyState }
          });

          // Update build status if deployment is ready
          if (vercelDeployment.readyState === 'READY') {
            await prisma.build.update({
              where: { id: deployment.buildId },
              data: { status: 'deployed' }
            });
          } else if (vercelDeployment.readyState === 'ERROR') {
            await prisma.build.update({
              where: { id: deployment.buildId },
              data: { status: 'failed' }
            });
          }
        }

        return NextResponse.json({
          deployment: {
            ...deployment,
            status: vercelDeployment.readyState,
            state: vercelDeployment.state
          }
        });
      }

      return NextResponse.json({ deployment });
    }

    if (buildId) {
      // Get deployments for specific build
      const deployments = await prisma.deployment.findMany({
        where: {
          buildId: buildId,
          userId: session.user.id
        },
        orderBy: {
          createdAt: 'desc'
        }
      });

      return NextResponse.json({ deployments });
    }

    return NextResponse.json({ deployments: [] });

  } catch (error: any) {
    console.error('Get deployment error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to get deployment status',
        details: error.message 
      },
      { status: 500 }
    );
  }
}

// Helper functions for Vercel API

async function getVercelProject(
  token: string,
  projectName: string,
  teamId?: string
): Promise<VercelProject | null> {
  const url = new URL('https://api.vercel.com/v9/projects/' + encodeURIComponent(projectName));
  if (teamId) {
    url.searchParams.set('teamId', teamId);
  }

  const response = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to get Vercel project: ${response.statusText}`);
  }

  return await response.json();
}

async function createVercelProject(
  token: string,
  config: {
    name: string;
    framework?: string;
    buildCommand?: string;
    outputDirectory?: string;
    installCommand?: string;
    rootDirectory?: string;
    gitRepository?: { type: string; repo: string };
  },
  teamId?: string
): Promise<VercelProject> {
  const url = new URL('https://api.vercel.com/v10/projects');
  if (teamId) {
    url.searchParams.set('teamId', teamId);
  }

  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: config.name,
      framework: config.framework || null,
      buildCommand: config.buildCommand || null,
      outputDirectory: config.outputDirectory || null,
      installCommand: config.installCommand || null,
      rootDirectory: config.rootDirectory || null,
      gitRepository: config.gitRepository || null
    })
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create Vercel project: ${error}`);
  }

  return await response.json();
}

async function updateVercelProject(
  token: string,
  projectId: string,
  config: {
    framework?: string;
    buildCommand?: string;
    outputDirectory?: string;
    installCommand?: string;
    rootDirectory?: string;
    envVars?: Record<string, string>;
  },
  teamId?: string
): Promise<void> {
  const url = new URL(`https://api.vercel.com/v10/projects/${projectId}`);
  if (teamId) {
    url.searchParams.set('teamId', teamId);
  }

  const response = await fetch(url.toString(), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      framework: config.framework || null,
      buildCommand: config.buildCommand || null,
      outputDirectory: config.outputDirectory || null,
      installCommand: config.installCommand || null,
      rootDirectory: config.rootDirectory || null
    })
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to update Vercel project: ${error}`);
  }
}

async function setEnvironmentVariables(
  token: string,
  projectId: string,
  envVars: Record<string, string>,
  teamId?: string
): Promise<void> {
  for (const [key, value] of Object.entries(envVars)) {
    const url = new URL(`https://api.vercel.com/v10/projects/${projectId}/env`);
    if (teamId) {
      url.searchParams.set('teamId', teamId);
    }

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        key,
        value,
        type: 'encrypted',
        target: ['production', 'preview', 'development']
      })
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`Failed to set env var ${key}:`, error);
    }
  }
}

async function triggerDeployment(
  token: string,
  config: {
    name: string;
    projectId: string;
    gitSource?: {
      type: string;
      repo: string;
      ref?: string;
    };
    target?: string;
    buildCommand?: string;
    outputDirectory?: string;
    installCommand?: string;
    rootDirectory?: string;
  },
  teamId?: string
): Promise<VercelDeployment> {
  const url = new URL('https://api.vercel.com/v13/deployments');
  if (teamId) {
    url.searchParams.set('teamId', teamId);
  }

  const deploymentPayload: any = {
    name: config.name,
    projectId: config.projectId,
    target: config.target || 'production'
  };

  if (config.gitSource) {
    deploymentPayload.gitSource = {
      type: config.gitSource.type,
      repo: config.gitSource.repo,
      ref: config.gitSource.ref || 'main'
    };
  }

  if (config.buildCommand) {
    deploymentPayload.buildCommand = config.buildCommand;
  }
  if (config.outputDirectory) {
    deploymentPayload.outputDirectory = config.outputDirectory;
  }
  if (config.installCommand) {
    deploymentPayload.installCommand = config.installCommand;
  }
  if (config.rootDirectory) {
    deploymentPayload.rootDirectory = config.rootDirectory;
  }

  const response = await fetch