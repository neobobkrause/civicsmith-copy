/* installer-steps: the kinds the module accepts and hands back, and those its files hand one another (the coding standard's
 * S4). The release and its signed manifest come from the installer's choice of release; a fleet member is the manifest's
 * entry, as `signatures` (`bio-plane/src/sshsig.mjs`) states it for `fleetStatement`. A value `installer-account` hands over
 * (the session, `cf`'s answers, `namesFor`'s names, `establishPlan`'s plan, the bindings `bindingsOf` reads) is not given a
 * kind here: it is left unstated (`*`) until installer-account states its own. */
/** @import { FleetMember, FleetPart } from "../../../bio-plane/src/sshsig.mjs" */
/** @import { Names } from "./account.mjs" */

/* ---- the caller's sinks ---- */

/**
 * @typedef {Object} Emit the progress sink: the module calls these three alone; each may answer a promise, which is awaited
 *   where a step begins
 * @property {(id: string, label: string) => void | Promise<void>} step a step begins, drawn with its label
 * @property {(id: string, label?: string) => void | Promise<void>} ok the step ends well, with what it says, or nothing
 * @property {(id: string, label?: string) => void | Promise<void>} no the step ends not well, with what it says, or nothing
 */
/** @typedef {((waited: number, bound: number) => void | Promise<void>) | null} OnWait the caller's way to draw a wait, told
 *  the nominal seconds waited and the nominal bound; null draws nothing */
/** @typedef {(said: string) => void} Note told a sentence the act goes on past (the plane's logs could not be confirmed) */

/* ---- what a release states ---- */

/** @typedef {Readonly<{ [key: string]: number }>} Limits limits stated by a release's bytes: each key's positive whole
 *  number (frozen) */
/**
 * @typedef {{ ok: true, limits: Limits } | { ok: false, why: "none" } | { ok: false, why: "unreadable", detail: string }}
 *   LimitsStatement what `planeLimits` (and `statedLimits`) answers: the one statement read, none, or one that does not read
 *   (`detail` says how)
 */
/**
 * @typedef {{ ok: true, crons: readonly string[] } | { ok: false, why: "none" } | { ok: false, why: "unreadable", detail: string }}
 *   CronsStatement what `planeCrons` and `planeCronsOfStream` answer: the plane's one schedule (frozen), none, or one that
 *   does not read
 */
/** @typedef {{ ok: true, limits: Limits | null } | { ok: false, why: string }} MemberLimitsStatement what `memberLimits`
 *  answers: a member's limits (null when it states none), or why they do not read, in words */

/**
 * @typedef {Object} Manifest a release's signed manifest (`RELEASE.json`, or the built-in `RELEASE_MANIFEST`)
 * @property {string} version the release's version
 * @property {string} sha256 the plane's hash (hex)
 * @property {number} bytes the plane's size
 * @property {string} [asset] the plane's file; absent is `bio-plane.bundled.mjs`
 * @property {string} [sig] the plane's signature (the installer's choice reads it; no step does)
 * @property {string} [signer] the key that signed it (no step reads it)
 * @property {FleetMember[]} [fleet] the members, in the manifest's order; absent is none
 * @property {string} [fleetSig] the fleet statement's signature; absent is unsigned
 */
/**
 * @typedef {Object} Release a release as the installer's choice of release answers it
 * @property {string} version
 * @property {Blob} blob the plane's exact bytes
 * @property {string} [sha] the plane's hash (hex); absent, `releaseSha` takes it from `blob` once and keeps it here
 * @property {boolean} capable whether the plane reports its store's and members' builds (`reportsBuilds`)
 * @property {"repository" | "built-in"} from which copy was chosen
 * @property {Manifest | null} man its signed manifest; null when the repository was unreachable
 * @property {string} [base] where its members are kept; absent is `RELEASE_LATEST`
 * @property {Limits} limits the plane's stated limits (R10)
 */
/**
 * @typedef {Object} Secrets the credentials an install generates
 * @property {string} boot `ADMIN_TOKEN`
 * @property {string} probe `PROBE_TOKEN`
 * @property {string} daemon `DAEMON_TOKEN`
 * @property {string} seal `ACCOUNT_SEAL_SECRET`
 * @property {string} [instanceAi] `INSTANCE_AI_TOKEN`, only when the operator gave a valid one
 */

/* ---- a binding of an upload, as the uploads build it ---- */

/** @typedef {{ type: "service", name: string, service: string }} ServiceBinding a service binding to a Worker */
/** @typedef {{ type: "browser", name: string }} BrowserBinding the Browser Rendering binding */
/** @typedef {{ type: "secret_text" | "plain_text", name: string, text: string }} TextBinding a secret or a plain text */
/** @typedef {{ type: "r2_bucket", name: string, bucket_name: string }} BucketBinding an R2 bucket */
/** @typedef {{ type: "durable_object_namespace", name: string, class_name: string, script_name?: string }} ObjectBinding a
 *  Durable Object class; `script_name` only when the class is another Worker's (cross-script) */
/** @typedef {{ type: "vpc_service", name: string, service_id: string }} VpcBinding a Workers VPC service */
/** @typedef {ServiceBinding | BrowserBinding | TextBinding | BucketBinding | ObjectBinding | VpcBinding} Binding one
 *  binding of an upload's metadata */

/* ---- what the plane's uploads take ---- */

/**
 * @typedef {Object} InstallOpts what `uploadInstall` is handed beside the release
 * @property {*} [names] the copy's names (installer-account's `namesFor`; unstated: as an
 *   optional `Names` it is read with no check for absence, which would need a run-time change); read by
 *   every install upload
 * @property {readonly string[]} [members] the bindable members the account holds; absent is none
 * @property {readonly string[]} [profiles] the jurisdiction profiles chosen; absent is none
 * @property {boolean} [noSelf] leave out `SELF`
 * @property {Note} [note]
 * @property {string | null} [storeLocation] the location hint for the team's record object; null or absent is none
 */
/**
 * @typedef {Object} UpdateOpts what `uploadUpdate` is handed beside `withR2` and the release
 * @property {*} [names] the copy's names (installer-account's `namesFor`; unstated: as an
 *   optional `Names` it is read with no check for absence, which would need a run-time change)
 * @property {readonly string[] | undefined} [members] the bindable members to bind; absent is none
 * @property {Secrets | undefined} [secrets] credentials just generated, which replace the kept ones (a resumed install)
 * @property {string | undefined} [daemon] the `DAEMON_TOKEN`; absent: `secrets.daemon`, else a new random value
 * @property {boolean | undefined} [noSelf] leave out `SELF`
 * @property {string | undefined} [instanceAi] `INSTANCE_AI_TOKEN`, bound only when valid
 * @property {string | undefined} [seal] `ACCOUNT_SEAL_SECRET`, given only when the copy holds none
 * @property {readonly string[] | undefined} [profiles] the jurisdiction profiles chosen
 * @property {readonly (string | null)[] | null | undefined} [ownHosts] the copy's own hosts; null or empty is none
 * @property {Note | undefined} [note]
 */
/**
 * @typedef {Object} InSyncArgs what `planeInSync` is handed beside the held bindings
 * @property {Names} names the copy's names (installer-account's `namesFor`)
 * @property {readonly string[]} members the bindable members the account holds
 * @property {readonly string[]} profiles the jurisdiction profiles chosen
 */

/* ---- a fleet member's own descriptions ---- */

/** @typedef {{ member: string, binding: string }} ClassBind a member a container class is bound into, and the binding name */
/**
 * @typedef {Object} ContainerClass one container class as its signed descriptor states it (`containerDescriptor`)
 * @property {string} class_name
 * @property {string} image the registry image, pinned by digest
 * @property {number} max_instances 1 to 1000
 * @property {ClassBind[]} bind the members it is bound into; absent in the descriptor is none
 * @property {string} [instance_type] the size it runs at; absent is none stated
 */
/** @typedef {{ binding: string, bucket: string }} OwnBucket one bucket a member binds, by its role (`captures` or
 *  `published`) */
/** @typedef {{ name: string, class_name: string }} ObjectDeclared one Durable Object a member binds of its own */
/** @typedef {{ tag: string, classes: string[] }} ObjectStep one migration step a member states: its tag and its classes */
/** @typedef {{ bindings: ObjectDeclared[], migrations: ObjectStep[] }} MemberObjects a member's own Durable Objects, as its
 *  `Worker` part states them */
/**
 * @typedef {Object} WorkerDescriptor a member's `Worker` part, read (`workerDescriptor`)
 * @property {OwnBucket[]} r2_buckets
 * @property {string[]} crons at most three
 * @property {MemberObjects} [durable_objects] absent is none
 */
/** @typedef {{ ok: true, d: ContainerClass } | { ok: false, why: string }} ContainerRead what `containerDescriptor` answers */
/** @typedef {{ ok: true, classes: ContainerClass[] } | { ok: false, why: string }} ClassesRead what `containerClasses`
 *  answers */
/** @typedef {{ ok: true, d: WorkerDescriptor } | { ok: false, why: string }} WorkerRead what `workerDescriptor` answers */
/** @typedef {"installer.image.unpinned" | "installer.image.unpullable"} ImageWhy why an image does not install
 *  (`IMAGE_UNPINNED`, `IMAGE_UNPULLABLE`) */

/* ---- a member's upload ---- */

/** @typedef {{ old_tag?: string, new_tag: string, new_sqlite_classes: string[] }} ClassesMigration a migration creating
 *  classes (a container member's) */
/** @typedef {{ old_tag?: string, new_tag: string, steps: { new_sqlite_classes: string[] }[] }} StepsMigration the steps
 *  after the tag held (`objectMigrations`) */
/** @typedef {ClassesMigration | StepsMigration} Migration */
/** @typedef {{ [path: string]: Uint8Array }} PartBytes a member's parts' bytes, by path */
/**
 * @typedef {Object} MemberExtra what `uploadMember` is handed beside the member and its bytes
 * @property {*} [names] the copy's names (installer-account's `namesFor`; unstated: as an
 *   optional `Names` it is read with no check for absence, which would need a run-time change); read by
 *   every member upload
 * @property {string | null} [heldTag] the migration tag the script holds; null or absent is none
 * @property {Migration | undefined} [migrations] the migration to send; absent is the one `objects` calls for
 * @property {MemberObjects | undefined} [objects] the member's own Durable Objects
 * @property {Limits | null} [limits] its stated limits; null or absent is none
 * @property {Binding[] | undefined} [bindings] further bindings (a container's classes, its buckets, a VPC service)
 * @property {Set<string>} [fleet] every member the release names, so a service to one is bound under the copy's names
 */

/* ---- the fleet ---- */

/**
 * @typedef {Object} MemberBytes a member's bytes, fetched again and checked at its upload
 * @property {Uint8Array} bundle
 * @property {PartBytes} partBytes every part that is not a description
 */
/**
 * @typedef {Object} LoadedMember a member `loadFleet` verified: what the later steps read, and no bytes
 * @property {FleetMember} m
 * @property {undefined} [error] absent: the member loaded
 * @property {FleetPart[]} box its `Container` parts; empty for a member that is no container
 * @property {Limits | null} limits its stated limits; null is none
 * @property {WorkerDescriptor} own its `Worker` part, or no buckets and no schedule without one
 * @property {ContainerClass[] | null} classes its container classes; null for a member that is no container
 * @property {boolean} workerPart whether it carries a `Worker` part
 * @property {() => Promise<MemberBytes>} bytes fetches its bytes again, checked against the same hashes
 */
/** @typedef {{ m: FleetMember, error: string }} MemberLeftOut a member `loadFleet` could not load, with why in words */
/** @typedef {{ skip: string } | { skip?: undefined, members: (LoadedMember | MemberLeftOut)[], fleet: Set<string> }} Loaded
 *  what `loadFleet` answers: why no member installs this time, or each member and every member the release names */
/**
 * @typedef {Object} FleetCtx what `installFleet` is handed beside the loaded fleet
 * @property {*} [names] the copy's names (installer-account's `namesFor`; unstated: as an
 *   optional `Names` it is read with no check for absence, which would need a run-time change)
 * @property {string | null | undefined} [scope] the scopes the token response stated; null or absent: it stated none
 * @property {*} [plan] the plan established (installer-account's `establishPlan`; unstated until it states its answer);
 *   absent, it is established here
 * @property {string | null | undefined} [vpc] the Workers VPC service named; anything but a valid id is none
 */
/** @typedef {{ ok: true, leftover: boolean }} ConditionsMet a container may install; `leftover`: the plan probe was left
 *  behind */
/**
 * @typedef {{ ok: false, code: "nopermission" | "freeplan", leftover?: undefined }
 *   | { ok: false, code: "permissionunknown" | "planunknown", said: string, leftover?: undefined }} ConditionsRefused why a
 *   container may not install (`conditionWhy` says it in words); `said` what Cloudflare or the plan's reading said
 */
/** @typedef {ConditionsMet | ConditionsRefused} Conditions what `containerConditions` answers */
/** @typedef {{ image: string, instance_type?: string }} ContainerConfig an application's configuration: its image and size */
/**
 * @typedef {Object} Placed what `placeContainer` answers
 * @property {"created" | "rolled out"} action
 * @property {string | null} lag the image lag; null when the platform holds the release's image
 * @property {*} id the application's id, as Cloudflare answers it (`cf`; unstated); none when it gave none
 * @property {string} appName
 * @property {ContainerConfig} config
 */
/**
 * @typedef {Object} PlacedContainer an application `installFleet` placed, for `confirmContainers` to restart
 * @property {string} member
 * @property {*} id the application's id, as Cloudflare answers it (`cf`; unstated)
 * @property {string} appName
 * @property {ContainerConfig} config
 */
/**
 * @typedef {Object} LeftMember a member `installFleet` left out
 * @property {string} member
 * @property {string} why in words
 * @property {string} [lacks] what the copy then lacks; absent is nothing said
 * @property {true} [out] a container member whose upload was never attempted: named at the fleet step, never a lag
 */
/**
 * @typedef {Object} FleetResult what `installFleet` answers when it ran (undefined when the fleet was skipped)
 * @property {string[]} done the members uploaded
 * @property {LeftMember[]} left
 * @property {string[]} imageLags
 * @property {string[]} completed the members the account already held
 * @property {PlacedContainer[]} containers
 */
/**
 * @typedef {Object} BindOpts what `bindMembers` is handed
 * @property {Names} names the copy's names (installer-account's `namesFor`)
 * @property {boolean} withR2 whether the buckets are restated
 * @property {string} [daemon] the `DAEMON_TOKEN` to restate
 * @property {boolean} [noSelf] leave out `SELF`
 * @property {readonly string[]} [profiles]
 * @property {readonly (string | null)[] | null} [ownHosts] the copy's own hosts; absent, null or empty is none
 * @property {boolean} [writeHosts] whether the hosts alone call for an upload
 */
/**
 * @typedef {Object} BindResult what `bindMembers` answers
 * @property {readonly string[]} bound the members the plane is bound to
 * @property {readonly string[]} unbound the members added that it is not bound to
 * @property {true} [put] the plane was uploaded again
 * @property {boolean} [hosts] whether the upload told the copy its hosts
 */

/* ---- the verdict ---- */

/**
 * @typedef {Object} Verdict whether the copy serves the release, and each part that lags (`servingVerdict`)
 * @property {boolean} confirmed
 * @property {string[]} lags each a sentence naming a part not on the release
 * @property {boolean} capable whether the release reports its builds
 */
/**
 * @typedef {Object} ContainersConfirmed what `confirmContainers` answers
 * @property {string[]} confirmed the container members serving the release
 * @property {string[]} restarted those rolled out again
 * @property {string[]} lags
 */
/**
 * @typedef {{ state: "clear" } | { state: "undetermined", why: string } | { state: "named", jobs: Array<*> }} LogpushRead
 *   what `logpushCheck` answers: `jobs` the jobs named, as Cloudflare lists them (`cf`; unstated)
 */
/**
 * @typedef {Object} LogsAnswer what `logsStep` answers
 * @property {string[]} lags
 * @property {"clear" | "undetermined" | "named"} state
 */

export {};
