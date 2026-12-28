declare const addonConfig: {
    id: string
    directoryName: string
    name: string
    description: string
    version: string
    author: string | string[]
    requirements: { minHostApi: 1; capabilities: ['lifecycle-v1'] }
    image: string
    banner: string
    libraryLogo: string
    tags: string[]
    dependencies: string[]
    allowedUrls: string[]
    supportedVersions: string[]
}

export default addonConfig
