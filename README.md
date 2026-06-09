# Vercel One-Click Deployment Tool

A powerful deployment automation tool that streamlines the process of deploying repositories and templates to Vercel with a single click. Features include Vercel OAuth integration, automated GitHub repository creation, build configuration, and real-time deployment status tracking.

## Features

- 🚀 **One-Click Deployment**: Deploy analyzed repositories or generated templates to Vercel instantly
- 🔐 **OAuth Integration**: Secure authentication with Vercel and GitHub
- 📦 **Automated Repository Creation**: Automatically create GitHub repositories for your deployments
- ⚙️ **Build Configuration**: Intelligent build settings and environment variable management
- 📊 **Deployment Tracking**: Real-time status updates and deployment history
- 🔄 **Preview Deployments**: Instant preview URLs for every deployment
- 🎨 **Modern UI**: Clean, responsive interface built with Next.js and Tailwind CSS

## Prerequisites

Before you begin, ensure you have the following installed:

- Node.js 18.x or higher
- npm, yarn, or pnpm
- A Vercel account
- A GitHub account

## Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```env
# Vercel OAuth Configuration
VERCEL_CLIENT_ID=your_vercel_client_id
VERCEL_CLIENT_SECRET=your_vercel_client_secret
VERCEL_REDIRECT_URI=http://localhost:3000/api/auth/vercel/callback

# GitHub OAuth Configuration
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_REDIRECT_URI=http://localhost:3000/api/auth/github/callback

# Database (if using persistent storage)
DATABASE_URL=your_database_connection_string

# NextAuth (for session management)
NEXTAUTH_SECRET=your_nextauth_secret
NEXTAUTH_URL=http://localhost:3000

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/vercel-deployment-tool.git
cd vercel-deployment-tool
```

### 2. Install Dependencies

```bash
npm install
# or
yarn install
# or
pnpm install
```

### 3. Set Up OAuth Applications

#### Vercel OAuth App

1. Go to [Vercel Dashboard](https://vercel.com/dashboard)
2. Navigate to Settings > OAuth Applications
3. Click "Create OAuth Application"
4. Fill in the details:
   - **Name**: Your app name
   - **Redirect URL**: `http://localhost:3000/api/auth/vercel/callback`
5. Copy the Client ID and Client Secret to your `.env.local`

#### GitHub OAuth App

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in the details:
   - **Application name**: Your app name
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/github/callback`
4. Copy the Client ID and Client Secret to your `.env.local`

### 4. Run the Development Server

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the application.

## Project Structure

```
vercel-deployment-tool/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── vercel/
│   │   │   │   ├── route.ts           # Vercel OAuth initialization
│   │   │   │   ├── callback/
│   │   │   │   │   └── route.ts       # OAuth callback handler
│   │   │   │   └── disconnect/
│   │   │   │       └── route.ts       # Disconnect Vercel account
│   │   │   └── github/
│   │   │       ├── route.ts           # GitHub OAuth initialization
│   │   │       └── callback/
│   │   │           └── route.ts       # GitHub OAuth callback
│   │   ├── build-app/
│   │   │   └── route.ts               # Build and prepare application
│   │   ├── github/
│   │   │   └── create-repo/
│   │   │       └── route.ts           # Create GitHub repository
│   │   ├── deploy/
│   │   │   ├── route.ts               # Trigger deployment
│   │   │   └── status/
│   │   │       └── route.ts           # Check deployment status
│   │   └── projects/
│   │       └── route.ts               # List Vercel projects
│   ├── dashboard/
│   │   ├── page.tsx                   # Main dashboard
│   │   └── built-apps/
│   │       └── page.tsx               # Deployed applications view
│   ├── layout.tsx                     # Root layout
│   └── page.tsx                       # Landing page
├── components/
│   ├── connect-vercel.tsx             # Vercel connection UI
│   ├── connect-github.tsx             # GitHub connection UI
│   ├── build-app-modal.tsx            # Deployment configuration modal
│   ├── deployment-card.tsx            # Deployment status card
│   └── ui/                            # Reusable UI components
├── lib/
│   ├── vercel-client.ts               # Vercel API client wrapper
│   ├── github-client.ts               # GitHub API client wrapper
│   ├── config-generator.ts            # Generate Vercel config
│   └── utils.ts                       # Utility functions
├── types/
│   ├── vercel.ts                      # Vercel type definitions
│   └── github.ts                      # GitHub type definitions
└── public/                            # Static assets
```

## API Reference

### Authentication Endpoints

#### `GET /api/auth/vercel`

Initiates the Vercel OAuth flow.

**Response:**
- Redirects to Vercel OAuth authorization page

#### `GET /api/auth/vercel/callback`

Handles the Vercel OAuth callback.

**Query Parameters:**
- `code` (string): OAuth authorization code
- `state` (string): CSRF protection token

**Response:**
```json
{
  "success": true,
  "user": {
    "id": "user_id",
    "name": "User Name",
    "email": "user@example.com"
  }
}
```

#### `POST /api/auth/vercel/disconnect`

Disconnects the Vercel account.

**Response:**
```json
{
  "success": true,
  "message": "Vercel account disconnected"
}
```

### Build & Deployment Endpoints

#### `POST /api/build-app`

Prepares an application for deployment.

**Request Body:**
```json
{
  "repositoryUrl": "https://github.com/user/repo",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "outputDirectory": ".next",
  "installCommand": "npm install",
  "environmentVariables": {
    "API_KEY": "value"
  }
}
```

**Response:**
```json
{
  "success": true,
  "buildId": "build_123",
  "config": {
    "framework": "nextjs",
    "buildCommand": "npm run build",
    "outputDirectory": ".next"
  }
}
```

#### `POST /api/github/create-repo`

Creates a new GitHub repository.

**Request Body:**
```json
{
  "name": "my-app",
  "description": "My application",
  "private": false,
  "files": {
    "package.json": "{ \"name\": \"my-app\" }",
    "README.md": "# My App"
  }
}
```

**Response:**
```json
{
  "success": true,
  "repository": {
    "id": 123456,
    "name": "my-app",
    "fullName": "username/my-app",
    "url": "https://github.com/username/my-app",
    "cloneUrl": "https://github.com/username/my-app.git"
  }
}
```

#### `POST /api/deploy`

Triggers a deployment to Vercel.

**Request Body:**
```json
{
  "projectName": "my-app",
  "repositoryUrl": "https://github.com/user/repo",
  "branch": "main",
  "environmentVariables": {
    "API_KEY": "value"
  },
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "outputDirectory": ".next",
  "installCommand": "npm install"
}
```

**Response:**
```json
{
  "success": true,
  "deployment": {
    "id": "dpl_123",
    "url": "https://my-app.vercel.app",
    "status": "BUILDING",
    "createdAt": 1234567890
  }
}
```

#### `GET /api/deploy/status?deploymentId=dpl_123`

Checks the status of a deployment.

**Query Parameters:**
- `deploymentId` (string): The deployment ID

**Response:**
```json
{
  "success": true,
  "deployment": {
    "id": "dpl_123",
    "url": "https://my-app.vercel.app",
    "status": "READY",
    "state": "READY",
    "readyState": "READY",
    "createdAt": 1234567890,
    "buildingAt": 1234567900,
    "readyAt": 1234568000
  }
}
```

### Project Management Endpoints

#### `GET /api/projects`

Lists all Vercel projects for the authenticated user.

**Response:**
```json
{
  "success": true,
  "projects": [
    {
      "id": "prj_123",
      "name": "my-app",
      "framework": "nextjs",
      "createdAt": 1234567890,
      "latestDeployment": {
        "id": "dpl_123",
        "url": "https://my-app.vercel.app",
        "status": "READY"
      }
    }
  ]
}
```

## Vercel Client Library

The `lib/vercel-client.ts` file provides a wrapper around the Vercel API:

```typescript
import { VercelClient } from '@/lib/vercel-client';

// Initialize the client
const client = new VercelClient(accessToken);

// Create a project
const project = await client.createProject({
  name: 'my-app',
  framework: 'nextjs',
  gitRepository: {
    type: 'github',
    repo: 'username/my-app'
  }
});

// Deploy a project
const deployment = await client.deployProject({
  projectId: project.id,
  target: 'production',
  gitSource: {
    type: 'github',
    ref: 'main',
    repoId: 123456
  }
});

// Get deployment status
const status = await client.getDeployment(deployment.id);

// List projects
const projects = await client.listProjects();

// Update environment variables
await client.updateEnvironmentVariables(projectId, {
  API_KEY: { type: 'encrypted', value: 'secret' }
});
```

## Configuration Generation

The `lib/config-generator.ts` file generates Vercel configuration:

```typescript
import { generateVercelConfig } from '@/lib/config-generator';

const config = generateVercelConfig({
  framework: 'nextjs',
  buildCommand: 'npm run build',
  outputDirectory: '.next',
  environmentVariables: {
    API_KEY: 'value'
  }
});

// Returns vercel.json compatible configuration
```

## Deployment Workflow

1. **Connect Accounts**: User connects Vercel and GitHub accounts via OAuth
2. **Configure Build**: User specifies build settings, environment variables, and framework
3. **Create Repository**: System creates a GitHub repository with the application code
4. **Trigger Deployment**: System creates a Vercel project and initiates deployment
5. **Track Status**: Real-time updates on build and deployment progress
6. **Access Application**: Preview and production URLs provided upon completion

## Supported Frameworks

- Next.js
- React (Create React App)
- Vue.js
- Nuxt.js
- Svelte
- SvelteKit
- Gatsby
- Remix
- Astro
- Static HTML

## Development

### Running Tests

```bash
npm run test
# or
yarn test
# or
pnpm test
```

### Building for Production

```bash
npm run build
# or
yarn build
# or
pnpm build
```

### Linting

```bash
npm run lint
# or
yarn lint
# or
pnpm lint
```

## Troubleshooting

### OAuth Redirect Mismatch

**Problem**: "Redirect URI mismatch" error during OAuth flow

**Solution**: Ensure the redirect URIs in your OAuth app settings match exactly with the values in your `.env.local` file, including the protocol (http/https) and port.

### Deployment Fails

**Problem**: Deployment fails with build errors

**Solution**: 
1. Check build command is correct for your framework
2. Verify environment variables are set correctly
3. Ensure output directory matches your build configuration
4. Review Vercel deployment logs for specific errors

### Token Expired

**Problem**: API calls fail with "Unauthorized" error

**Solution**: Disconnect and reconnect your Vercel account to refresh the OAuth token.

### Repository Creation Fails

**Problem**: Unable to create GitHub repository

**Solution**:
1. Verify GitHub OAuth token has `repo` scope
2. Check if repository name is available
3. Ensure you haven't exceeded GitHub API rate limits

## Security Considerations

- **OAuth Tokens**: Tokens are stored securely and never exposed to the client
- **Environment Variables**: Sensitive variables are encrypted in Vercel
- **CSRF Protection**: State parameters used in OAuth flows
- **API Rate Limiting**: Implement rate limiting to prevent abuse
- **Input Validation**: All user inputs are validated and sanitized

## Performance Optimization

- **Caching**: API responses cached where appropriate
- **Incremental Builds**: Leverages Vercel's incremental static regeneration
- **Edge Network**: Deployments distributed globally via Vercel's edge network
- **Build Optimization**: Framework-specific optimizations applied automatically

## Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- Use TypeScript for type safety
- Follow ESLint configuration
- Write meaningful commit messages
- Add tests for new features
- Update documentation as needed

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For issues, questions, or contributions:

- **Issues**: [GitHub Issues](https://github.com/yourusername/vercel-deployment-tool/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/vercel-deployment-tool/discussions)
- **Email**: support@yourapp.com

## Acknowledgments

- [Vercel](https://vercel.com) for the deployment platform and API
- [GitHub](https://github.com) for repository hosting and API
- [Next.js](https://nextjs.org) for the React framework
- The open-source community for inspiration and tools

## Roadmap

- [ ] Support for more deployment platforms (Netlify, Railway)
- [ ] Advanced deployment strategies (A/B testing, canary deployments)
- [ ] Team collaboration features
- [ ] Deployment analytics and insights
- [ ] Custom domain management
- [ ] Rollback functionality
- [ ] Multi-region deployments
- [ ] Deployment templates library
- [ ] CLI tool for automation
- [ ] Webhook integrations

## Changelog

### v1.0.0 (Current)

- Initial release
- Vercel OAuth integration
- GitHub repository creation
- One-click deployments
- Deployment