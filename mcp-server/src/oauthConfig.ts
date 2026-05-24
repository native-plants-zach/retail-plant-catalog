/**
 * MCP OAuth (RFC 9728) + Auth0 JWT validation config from environment.
 */
import { URL } from "node:url";

export type OAuthConfig = {
  resourceServerUrl: string;
  authorizationServerUrl: string;
  protectedResourceMetadataPath: string;
  protectedResourceMetadataUrl: string;
  scopesSupported: string[];
  audience: string;
  issuerBaseUrl: string;
};

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function loadOAuthConfig(): OAuthConfig | null {
  const resourceServerUrl = process.env.OAUTH_RESOURCE_SERVER_URL?.trim();
  const authorizationServerUrl = process.env.OAUTH_AUTHORIZATION_SERVER_URL?.trim();
  if (!resourceServerUrl || !authorizationServerUrl) {
    return null;
  }

  const resource = trimTrailingSlash(resourceServerUrl);
  const authServer = trimTrailingSlash(authorizationServerUrl);
  const parsed = new URL(resource);
  const resourcePath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
  const protectedResourceMetadataPath = `/.well-known/oauth-protected-resource${resourcePath}`;
  const protectedResourceMetadataUrl = `${parsed.origin}${protectedResourceMetadataPath}`;

  const scopesSupported =
    process.env.OAUTH_SCOPES_SUPPORTED?.split(",")
      .map((s) => s.trim())
      .filter(Boolean) ?? [];

  const audience = process.env.OAUTH_AUDIENCE?.trim() || resource;
  const issuerBaseUrl = process.env.OAUTH_ISSUER_BASE_URL?.trim() || `${authServer}/`;

  return {
    resourceServerUrl: resource,
    authorizationServerUrl: authServer,
    protectedResourceMetadataPath,
    protectedResourceMetadataUrl,
    scopesSupported,
    audience,
    issuerBaseUrl: issuerBaseUrl.endsWith("/") ? issuerBaseUrl : `${issuerBaseUrl}/`,
  };
}

export function protectedResourceMetadataDocument(config: OAuthConfig) {
  return {
    resource: config.resourceServerUrl,
    authorization_servers: [config.authorizationServerUrl],
    scopes_supported: config.scopesSupported,
    bearer_methods_supported: ["header"],
  };
}

export function wwwAuthenticateChallenge(config: OAuthConfig, description: string): string {
  const safeDescription = description.replace(/"/g, '\\"');
  return `Bearer error="invalid_token", error_description="${safeDescription}", resource_metadata="${config.protectedResourceMetadataUrl}"`;
}
