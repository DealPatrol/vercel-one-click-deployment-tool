import { z } from 'zod';

export const BlueprintSchema = z.object({
  name: z.string(),
  framework: z.string().optional(),
  buildCommand: z.string().optional(),
  outputDirectory: z.string().optional(),
  installCommand: z.string().optional(),
  devCommand: z.string().optional(),
  environmentVariables: z.array(z.object({
    key: z.string(),
    value: z.string().optional(),
    target: z.array(z.enum(['production', 'preview', 'development'])).optional(),
  })).optional(),
  regions: z.array(z.string()).optional(),
  routes: z.array(z.object({
    src: z.string(),
    dest: z.string().optional(),
    headers: z.record(z.string()).optional(),
    methods: z.array(z.string()).optional(),
    status: z.number().optional(),
    continue: z.boolean().optional(),
  })).optional(),
  rewrites: z.array(z.object({
    source: z.string(),
    destination: z.string(),
  })).optional(),
  redirects: z.array(z.object({
    source: z.string(),
    destination: z.string(),
    permanent: z.boolean().optional(),
  })).optional(),
  headers: z.array(z.object({
    source: z.string(),
    headers: z.array(z.object({
      key: z.string(),
      value: z.string(),
    })),
  })).optional(),
  crons: z.array(z.object({
    path: z.string(),
    schedule: z.string(),
  })).optional(),
  functions: z.record(z.object({
    memory: z.number().optional(),
    maxDuration: z.number().optional(),
  })).optional(),
});

export type Blueprint = z.infer<typeof BlueprintSchema>;

export interface VercelConfig {
  version?: 2 | 3;
  name?: string;
  build?: {
    env?: Record<string, string>;
  };
  buildCommand?: string;
  devCommand?: string;
  installCommand?: string;
  outputDirectory?: string;
  framework?: string;
  rewrites?: Array<{
    source: string;
    destination: string;
  }>;
  redirects?: Array<{
    source: string;
    destination: string;
    permanent?: boolean;
    statusCode?: number;
  }>;
  headers?: Array<{
    source: string;
    headers: Array<{
      key: string;
      value: string;
    }>;
  }>;
  routes?: Array<{
    src: string;
    dest?: string;
    headers?: Record<string, string>;
    methods?: string[];
    status?: number;
    continue?: boolean;
  }>;
  regions?: string[];
  functions?: Record<string, {
    memory?: number;
    maxDuration?: number;
  }>;
  crons?: Array<{
    path: string;
    schedule: string;
  }>;
  env?: Record<string, string>;
  public?: boolean;
  cleanUrls?: boolean;
  trailingSlash?: boolean;
}

export interface ProjectConfig {
  name: string;
  framework?: string;
  buildCommand?: string;
  outputDirectory?: string;
  installCommand?: string;
  devCommand?: string;
  environmentVariables?: Array<{
    key: string;
    value?: string;
    target?: ('production' | 'preview' | 'development')[];
  }>;
  rootDirectory?: string;
}

const FRAMEWORK_CONFIGS: Record<string, Partial<VercelConfig>> = {
  'nextjs': {
    framework: 'nextjs',
    buildCommand: 'next build',
    devCommand: 'next dev',
    installCommand: 'npm install',
    outputDirectory: '.next',
  },
  'react': {
    framework: 'create-react-app',
    buildCommand: 'npm run build',
    devCommand: 'npm start',
    installCommand: 'npm install',
    outputDirectory: 'build',
  },
  'vite': {
    framework: 'vite',
    buildCommand: 'vite build',
    devCommand: 'vite',
    installCommand: 'npm install',
    outputDirectory: 'dist',
  },
  'vue': {
    framework: 'vue',
    buildCommand: 'npm run build',
    devCommand: 'npm run serve',
    installCommand: 'npm install',
    outputDirectory: 'dist',
  },
  'nuxt': {
    framework: 'nuxtjs',
    buildCommand: 'nuxt build',
    devCommand: 'nuxt dev',
    installCommand: 'npm install',
    outputDirectory: '.output',
  },
  'svelte': {
    framework: 'svelte',
    buildCommand: 'npm run build',
    devCommand: 'npm run dev',
    installCommand: 'npm install',
    outputDirectory: 'build',
  },
  'sveltekit': {
    framework: 'sveltekit',
    buildCommand: 'svelte-kit build',
    devCommand: 'svelte-kit dev',
    installCommand: 'npm install',
    outputDirectory: 'build',
  },
  'astro': {
    framework: 'astro',
    buildCommand: 'astro build',
    devCommand: 'astro dev',
    installCommand: 'npm install',
    outputDirectory: 'dist',
  },
  'angular': {
    framework: 'angular',
    buildCommand: 'ng build',
    devCommand: 'ng serve',
    installCommand: 'npm install',
    outputDirectory: 'dist',
  },
  'gatsby': {
    framework: 'gatsby',
    buildCommand: 'gatsby build',
    devCommand: 'gatsby develop',
    installCommand: 'npm install',
    outputDirectory: 'public',
  },
  'remix': {
    framework: 'remix',
    buildCommand: 'remix build',
    devCommand: 'remix dev',
    installCommand: 'npm install',
    outputDirectory: 'build',
  },
  'static': {
    framework: undefined,
    buildCommand: undefined,
    devCommand: undefined,
    installCommand: undefined,
    outputDirectory: undefined,
  },
};

export function generateVercelConfig(blueprint: Blueprint): VercelConfig {
  const config: VercelConfig = {
    version: 3,
  };

  // Set framework defaults if framework is specified
  if (blueprint.framework) {
    const frameworkKey = blueprint.framework.toLowerCase();
    const frameworkDefaults = FRAMEWORK_CONFIGS[frameworkKey] || {};
    Object.assign(config, frameworkDefaults);
  }

  // Override with blueprint-specific values
  if (blueprint.name) {
    config.name = blueprint.name;
  }

  if (blueprint.buildCommand) {
    config.buildCommand = blueprint.buildCommand;
  }

  if (blueprint.outputDirectory) {
    config.outputDirectory = blueprint.outputDirectory;
  }

  if (blueprint.installCommand) {
    config.installCommand = blueprint.installCommand;
  }

  if (blueprint.devCommand) {
    config.devCommand = blueprint.devCommand;
  }

  // Add environment variables
  if (blueprint.environmentVariables && blueprint.environmentVariables.length > 0) {
    config.env = {};
    config.build = { env: {} };

    blueprint.environmentVariables.forEach(envVar => {
      if (envVar.value) {
        config.env![envVar.key] = envVar.value;
        config.build!.env![envVar.key] = envVar.value;
      }
    });
  }

  // Add regions
  if (blueprint.regions && blueprint.regions.length > 0) {
    config.regions = blueprint.regions;
  }

  // Add routes
  if (blueprint.routes && blueprint.routes.length > 0) {
    config.routes = blueprint.routes;
  }

  // Add rewrites
  if (blueprint.rewrites && blueprint.rewrites.length > 0) {
    config.rewrites = blueprint.rewrites;
  }

  // Add redirects
  if (blueprint.redirects && blueprint.redirects.length > 0) {
    config.redirects = blueprint.redirects.map(redirect => ({
      ...redirect,
      statusCode: redirect.permanent ? 308 : 307,
    }));
  }

  // Add headers
  if (blueprint.headers && blueprint.headers.length > 0) {
    config.headers = blueprint.headers;
  }

  // Add crons
  if (blueprint.crons && blueprint.crons.length > 0) {
    config.crons = blueprint.crons;
  }

  // Add functions configuration
  if (blueprint.functions) {
    config.functions = blueprint.functions;
  }

  // Remove undefined values to keep config clean
  return Object.fromEntries(
    Object.entries(config).filter(([_, value]) => value !== undefined)
  ) as VercelConfig;
}

export function generateProjectConfig(blueprint: Blueprint): ProjectConfig {
  const config: ProjectConfig = {
    name: blueprint.name,
  };

  // Set framework defaults if framework is specified
  if (blueprint.framework) {
    const frameworkKey = blueprint.framework.toLowerCase();
    const frameworkDefaults = FRAMEWORK_CONFIGS[frameworkKey] || {};
    
    if (frameworkDefaults.framework) {
      config.framework = frameworkDefaults.framework;
    }
    if (frameworkDefaults.buildCommand) {
      config.buildCommand = frameworkDefaults.buildCommand;
    }
    if (frameworkDefaults.outputDirectory) {
      config.outputDirectory = frameworkDefaults.outputDirectory;
    }
    if (frameworkDefaults.installCommand) {
      config.installCommand = frameworkDefaults.installCommand;
    }
    if (frameworkDefaults.devCommand) {
      config.devCommand = frameworkDefaults.devCommand;
    }
  }

  // Override with blueprint-specific values
  if (blueprint.buildCommand) {
    config.buildCommand = blueprint.buildCommand;
  }

  if (blueprint.outputDirectory) {
    config.outputDirectory = blueprint.outputDirectory;
  }

  if (blueprint.installCommand) {
    config.installCommand = blueprint.installCommand;
  }

  if (blueprint.devCommand) {
    config.devCommand = blueprint.devCommand;
  }

  if (blueprint.environmentVariables && blueprint.environmentVariables.length > 0) {
    config.environmentVariables = blueprint.environmentVariables;
  }

  return config;
}

export function validateBlueprint(blueprint: unknown): Blueprint {
  return BlueprintSchema.parse(blueprint);
}

export function getSupportedFrameworks(): string[] {
  return Object.keys(FRAMEWORK_CONFIGS);
}

export function getFrameworkDefaults(framework: string): Partial<VercelConfig> | undefined {
  return FRAMEWORK_CONFIGS[framework.toLowerCase()];
}

export function mergeConfigs(base: VercelConfig, override: Partial<VercelConfig>): VercelConfig {
  return {
    ...base,
    ...override,
    env: {
      ...base.env,
      ...override.env,
    },
    build: {
      ...base.build,
      ...override.build,
      env: {
        ...base.build?.env,
        ...override.build?.env,
      },
    },
    functions: {
      ...base.functions,
      ...override.functions,
    },
    routes: override.routes || base.routes,
    rewrites: override.rewrites || base.rewrites,
    redirects: override.redirects || base.redirects,
    headers: override.headers || base.headers,
    crons: override.crons || base.crons,
    regions: override.regions || base.regions,
  };
}

export function stringifyVercelConfig(config: VercelConfig): string {
  return JSON.stringify(config, null, 2);
}

export function detectFramework(packageJson: any): string | undefined {
  const dependencies = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies,
  };

  if (dependencies.next) return 'nextjs';
  if (dependencies.nuxt) return 'nuxt';
  if (dependencies['@sveltejs/kit']) return 'sveltekit';
  if (dependencies.svelte) return 'svelte';
  if (dependencies.astro) return 'astro';
  if (dependencies.gatsby) return 'gatsby';
  if (dependencies['@remix-run/react']) return 'remix';
  if (dependencies['@angular/core']) return 'angular';
  if (dependencies.vue && dependencies['@vue/cli-service']) return 'vue';
  if (dependencies.vite) return 'vite';
  if (dependencies.react) return 'react';

  return undefined;
}

export function createDefaultBlueprint(name: string, framework?: string): Blueprint {
  return {
    name,
    framework,
    environmentVariables: [],
  };
}