```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

interface DeploymentStatusResponse {
  id: string;
  status: 'QUEUED' | 'BUILDING' | 'READY' | 'ERROR' | 'CANCELED';
  url?: string;
  readyState: 'QUEUED' | 'BUILDING' | 'READY' | 'ERROR' | 'CANCELED';
  created: number;
  buildingAt?: number;
  ready?: number;
  alias?: string[];
  aliasAssigned?: number;
  aliasError?: {
    code: string;
    message: string;
  };
  meta?: Record<string, any>;
  target?: string;
  build?: {
    env: string[];
  };
  name?: string;
}

interface VercelBuildLog {
  deploymentId: string;
  entrypoint: string;
  id: string;
  message: string;
  timestamp: number;
  type: 'stdout' | 'stderr' | 'info' | 'error' | 'warning';
  serial?: string;
  created?: number;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const deploymentId = params.id;

    // Get deployment from database
    const deployment = await prisma.deployment.findUnique({
      where: {
        id: deploymentId,
      },
      include: {
        builtApp: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!deployment) {
      return NextResponse.json(
        { error: 'Deployment not found' },
        { status: 404 }
      );
    }

    // Verify user owns this deployment
    if (deployment.builtApp.user.email !== session.user.email) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Get Vercel access token
    const user = await prisma.user.findUnique({
      where: {
        email: session.user.email,
      },
      select: {
        vercelAccessToken: true,
        vercelTeamId: true,
      },
    });

    if (!user?.vercelAccessToken) {
      return NextResponse.json(
        { error: 'Vercel account not connected' },
        { status: 400 }
      );
    }

    const vercelDeploymentId = deployment.vercelDeploymentId;

    if (!vercelDeploymentId) {
      return NextResponse.json(
        {
          status: 'PENDING',
          message: 'Deployment not yet initiated',
        },
        { status: 200 }
      );
    }

    // Fetch deployment status from Vercel
    const teamParam = user.vercelTeamId ? `?teamId=${user.vercelTeamId}` : '';
    const deploymentResponse = await fetch(
      `https://api.vercel.com/v13/deployments/${vercelDeploymentId}${teamParam}`,
      {
        headers: {
          Authorization: `Bearer ${user.vercelAccessToken}`,
        },
      }
    );

    if (!deploymentResponse.ok) {
      const errorData = await deploymentResponse.json().catch(() => ({}));
      
      // If deployment not found on Vercel but exists in DB, mark as error
      if (deploymentResponse.status === 404) {
        await prisma.deployment.update({
          where: { id: deploymentId },
          data: {
            status: 'ERROR',
            errorMessage: 'Deployment not found on Vercel',
            updatedAt: new Date(),
          },
        });

        return NextResponse.json(
          {
            status: 'ERROR',
            error: 'Deployment not found on Vercel',
          },
          { status: 404 }
        );
      }

      throw new Error(
        errorData.error?.message || 'Failed to fetch deployment status'
      );
    }

    const deploymentData: DeploymentStatusResponse = await deploymentResponse.json();

    // Fetch build logs
    const logsResponse = await fetch(
      `https://api.vercel.com/v2/deployments/${vercelDeploymentId}/events${teamParam}`,
      {
        headers: {
          Authorization: `Bearer ${user.vercelAccessToken}`,
        },
      }
    );

    let logs: VercelBuildLog[] = [];
    if (logsResponse.ok) {
      logs = await logsResponse.json();
    }

    // Map Vercel status to our status
    let status = deploymentData.readyState;
    let url = deploymentData.url ? `https://${deploymentData.url}` : undefined;

    // Update deployment in database
    const updateData: any = {
      status: status,
      updatedAt: new Date(),
    };

    if (url) {
      updateData.url = url;
    }

    if (status === 'READY') {
      updateData.completedAt = new Date(deploymentData.ready || Date.now());
    }

    if (status === 'ERROR') {
      // Try to extract error message from logs
      const errorLogs = logs.filter((log) => log.type === 'error' || log.type === 'stderr');
      const errorMessage = errorLogs.length > 0
        ? errorLogs.map((log) => log.message).join('\n')
        : 'Deployment failed';
      
      updateData.errorMessage = errorMessage;
    }

    await prisma.deployment.update({
      where: { id: deploymentId },
      data: updateData,
    });

    // Format logs for response
    const formattedLogs = logs
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((log) => ({
        id: log.id,
        message: log.message,
        timestamp: log.timestamp,
        type: log.type,
        created: log.created,
      }));

    // Prepare response
    const response = {
      id: deploymentId,
      vercelDeploymentId: vercelDeploymentId,
      status: status,
      url: url,
      readyState: deploymentData.readyState,
      created: deploymentData.created,
      buildingAt: deploymentData.buildingAt,
      ready: deploymentData.ready,
      aliases: deploymentData.alias || [],
      meta: deploymentData.meta,
      target: deploymentData.target,
      name: deploymentData.name,
      logs: formattedLogs,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('Error fetching deployment status:', error);

    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    // Try to update deployment status to error
    try {
      await prisma.deployment.update({
        where: { id: params.id },
        data: {
          status: 'ERROR',
          errorMessage: errorMessage,
          updatedAt: new Date(),
        },
      });
    } catch (updateError) {
      console.error('Error updating deployment status:', updateError);
    }

    return NextResponse.json(
      {
        error: 'Failed to fetch deployment status',
        message: errorMessage,
      },
      { status: 500 }
    );
  }
}
```