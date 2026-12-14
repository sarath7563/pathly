export type CareerRole = {
  title: string;
  category: string;
  aliases: string[];
  coreSkills: string[];
  tools: string[];
  entryFocus: string;
};

const roleRows: Array<[string, string, string, string, string, string]> = [
  ['Frontend Developer','Software Development','Front End Developer|UI Developer','HTML, CSS, JavaScript, TypeScript, React, accessibility','React, Vue, Angular, Vite, browser devtools','Build accessible interfaces, responsive layouts, component architecture and API integration.'],
  ['Backend Developer','Software Development','Server-side Developer|API Developer','Programming, HTTP, REST APIs, databases, authentication, testing','Node.js, Express, Java, Spring Boot, Python, Django, .NET','Design secure APIs, data models, validation, error handling and tests.'],
  ['Full Stack Developer','Software Development','Fullstack Developer|Full Stack Engineer','Frontend, backend, APIs, SQL, authentication, testing, deployment','React, Node.js, TypeScript, PostgreSQL, Docker','Build and deploy complete applications across the stack.'],
  ['Software Engineer','Software Development','Software Developer|Application Engineer','Data structures, algorithms, programming, OOP, testing, system design','Java, Python, C++, Git, Linux','Develop maintainable software and demonstrate problem-solving with projects.'],
  ['Java Developer','Software Development','Java Software Developer','Java, OOP, collections, concurrency, SQL, REST APIs','Spring Boot, Maven, JUnit, Hibernate','Build Java services and understand JVM, testing and persistence.'],
  ['Python Developer','Software Development','Python Software Engineer','Python, OOP, data structures, APIs, testing, SQL','FastAPI, Django, Flask, pytest','Build tested Python applications, APIs and automation scripts.'],
  ['.NET Developer','Software Development','Dot Net Developer|C# Developer','C#, .NET, OOP, SQL, APIs, testing','ASP.NET Core, Entity Framework, Azure, xUnit','Build secure .NET services and data-driven applications.'],
  ['C++ Developer','Software Development','C Plus Plus Developer','C++, memory management, data structures, algorithms, concurrency','STL, CMake, gdb, Linux','Demonstrate systems programming, performance and debugging.'],
  ['Go Developer','Software Development','Golang Developer','Go, concurrency, HTTP, APIs, testing, SQL','Gin, Echo, Go test, Docker','Build concurrent services and reliable backend systems.'],
  ['PHP Developer','Software Development','Laravel Developer','PHP, OOP, SQL, HTTP, APIs, security','Laravel, Symfony, Composer, PHPUnit','Build secure server-rendered applications and APIs.'],
  ['Ruby Developer','Software Development','Ruby on Rails Developer','Ruby, OOP, SQL, HTTP, testing','Rails, RSpec, PostgreSQL','Build maintainable web applications with tests and database design.'],
  ['Mobile App Developer','Software Development','Mobile Developer','Programming, UI, APIs, app lifecycle, testing','Kotlin, Swift, Flutter, React Native','Build, test and release mobile applications.'],
  ['Android Developer','Software Development','Android Engineer','Kotlin, Java, Android SDK, lifecycle, networking','Android Studio, Jetpack Compose, Room','Build native Android apps with lifecycle-aware architecture.'],
  ['iOS Developer','Software Development','iPhone Developer','Swift, UIKit or SwiftUI, concurrency, networking','Xcode, SwiftUI, XCTest','Build native iOS apps and understand Apple platform patterns.'],
  ['Game Developer','Software Development','Gameplay Programmer','Programming, mathematics, physics, algorithms','Unity, Unreal Engine, C#, C++','Build playable prototypes and understand game loops and optimization.'],
  ['Embedded Software Engineer','Software Development','Embedded Developer|Firmware Engineer','C, C++, microcontrollers, electronics basics, debugging','STM32, Arduino, ESP32, RTOS, JTAG','Develop firmware and reason about memory, timing and hardware interfaces.'],
  ['Data Analyst','Data & Analytics','Business Data Analyst|Junior Data Analyst','SQL, spreadsheets, statistics, data cleaning, visualization, communication','Excel, Google Sheets, Python, Tableau, Power BI','Clean data, answer business questions and communicate insights with dashboards.'],
  ['Business Analyst','Data & Analytics','IT Business Analyst|Systems Business Analyst','Requirements, process mapping, SQL basics, analysis, communication','Jira, Confluence, Excel, BPMN, Power BI','Elicit requirements, document processes and translate needs into testable outcomes.'],
  ['Business Intelligence Analyst','Data & Analytics','BI Analyst','SQL, dimensional modeling, KPIs, visualization, business analysis','Power BI, Tableau, Looker, dbt','Build trusted reporting and explain KPI definitions and trends.'],
  ['BI Developer','Data & Analytics','Business Intelligence Developer','SQL, data modeling, ETL, dashboard design','Power BI, SSRS, Tableau, SQL Server','Develop semantic models, reports and performant BI solutions.'],
  ['Data Scientist','Data & Analytics','Applied Data Scientist','Statistics, Python, SQL, machine learning, experimentation','pandas, scikit-learn, Jupyter, MLflow','Frame analytical problems, validate models and communicate uncertainty.'],
  ['Data Engineer','Data & Analytics','Big Data Engineer','SQL, Python, data modeling, ETL/ELT, distributed systems','Spark, Airflow, dbt, Kafka, cloud warehouses','Build reliable data pipelines with testing, observability and data quality.'],
  ['Analytics Engineer','Data & Analytics','Data Analytics Engineer','SQL, dimensional modeling, transformation testing, Git','dbt, Snowflake, BigQuery, Redshift','Transform raw data into documented, tested analytics models.'],
  ['Database Administrator','Data & Analytics','DBA','SQL, backup and recovery, indexing, access control, monitoring','PostgreSQL, MySQL, SQL Server, Oracle','Operate databases securely and maintain performance and recoverability.'],
  ['Database Developer','Data & Analytics','SQL Developer','SQL, schema design, stored procedures, query optimization','PostgreSQL, Oracle, SQL Server, MySQL','Design schemas and write maintainable, performant database logic.'],
  ['Data Architect','Data & Analytics','Enterprise Data Architect','Data modeling, governance, integration, security, architecture','ER modeling, cloud data platforms, catalogs','Design governed data platforms and document architectural trade-offs.'],
  ['Machine Learning Engineer','AI & Machine Learning','ML Engineer','Python, statistics, ML algorithms, software engineering, deployment','scikit-learn, PyTorch, TensorFlow, MLflow','Train, evaluate, deploy and monitor reproducible machine-learning systems.'],
  ['AI Engineer','AI & Machine Learning','Artificial Intelligence Engineer','Python, ML fundamentals, APIs, evaluation, data handling','PyTorch, TensorFlow, model APIs, vector databases','Build AI-powered products with evaluation, safety and production monitoring.'],
  ['Generative AI Engineer','AI & Machine Learning','GenAI Engineer|LLM Engineer','Python, LLM concepts, prompt design, retrieval, evaluation','RAG, embeddings, vector stores, model APIs, LangChain','Build grounded LLM workflows and measure quality, latency and cost.'],
  ['Deep Learning Engineer','AI & Machine Learning','Neural Network Engineer','Linear algebra, calculus, Python, neural networks, optimization','PyTorch, TensorFlow, CUDA','Train and debug neural networks with sound evaluation practices.'],
  ['NLP Engineer','AI & Machine Learning','Natural Language Processing Engineer','Python, linguistics basics, transformers, evaluation','Hugging Face, spaCy, PyTorch','Build and evaluate language-processing systems.'],
  ['Computer Vision Engineer','AI & Machine Learning','Vision AI Engineer','Python, linear algebra, image processing, deep learning','OpenCV, PyTorch, TensorFlow','Develop vision pipelines and evaluate performance across data conditions.'],
  ['MLOps Engineer','AI & Machine Learning','Machine Learning Operations Engineer','Python, CI/CD, containers, model lifecycle, monitoring','MLflow, Kubeflow, Docker, Kubernetes','Automate model deployment, reproducibility and monitoring.'],
  ['AI Research Engineer','AI & Machine Learning','Research Software Engineer AI','Math, Python, deep learning, experimentation, scientific writing','PyTorch, JAX, experiment tracking','Reproduce papers, run controlled experiments and report limitations.'],
  ['Prompt Engineer','AI & Machine Learning','LLM Prompt Specialist','Task decomposition, prompt design, evaluation, domain knowledge','LLM platforms, structured outputs, eval harnesses','Design testable prompts and evaluate consistency, robustness and safety.'],
  ['Cloud Engineer','Cloud & DevOps','Cloud Infrastructure Engineer','Networking, Linux, IAM, scripting, cloud architecture','AWS, Azure, GCP, Terraform','Provision secure cloud infrastructure and operate services reliably.'],
  ['AWS Cloud Engineer','Cloud & DevOps','AWS Engineer','AWS networking, IAM, compute, storage, monitoring, automation','EC2, S3, VPC, Lambda, CloudFormation','Design secure AWS workloads and demonstrate cost-aware operations.'],
  ['Azure Cloud Engineer','Cloud & DevOps','Azure Engineer','Azure identity, networking, compute, storage, monitoring','Azure CLI, ARM/Bicep, Entra ID','Build and operate Azure solutions with identity and governance controls.'],
  ['Google Cloud Engineer','Cloud & DevOps','GCP Engineer','GCP IAM, networking, compute, storage, observability','GKE, BigQuery, Cloud Run, Terraform','Deploy secure, observable workloads on Google Cloud.'],
  ['DevOps Engineer','Cloud & DevOps','Build and Release Engineer','Linux, networking, scripting, CI/CD, containers, monitoring','GitHub Actions, Jenkins, Docker, Kubernetes','Automate delivery and improve deployment reliability.'],
  ['Site Reliability Engineer','Cloud & DevOps','SRE','Linux, distributed systems, observability, incident response, automation','Prometheus, Grafana, Kubernetes, Terraform','Use SLOs, error budgets and automation to improve service reliability.'],
  ['Platform Engineer','Cloud & DevOps','Internal Developer Platform Engineer','Kubernetes, cloud, automation, developer experience, security','Backstage, Terraform, Argo CD, Kubernetes','Build paved roads and self-service infrastructure for engineering teams.'],
  ['Kubernetes Engineer','Cloud & DevOps','Container Platform Engineer','Containers, networking, Linux, orchestration, security','Kubernetes, Helm, CNI, Prometheus','Operate clusters and debug workloads, networking and storage.'],
  ['Release Engineer','Cloud & DevOps','Build Engineer','Build systems, versioning, CI/CD, scripting, testing','Jenkins, GitHub Actions, Maven, Gradle','Create repeatable release pipelines and artifact controls.'],
  ['Cybersecurity Analyst','Cybersecurity','Information Security Analyst','Networking, Linux, security fundamentals, logs, incident triage','SIEM, Wireshark, endpoint tools, MITRE ATT&CK','Investigate alerts, document evidence and follow incident procedures.'],
  ['SOC Analyst','Cybersecurity','Security Operations Center Analyst','Log analysis, networking, incident triage, threat concepts','Splunk, Sentinel, QRadar, Elastic','Triage security events and escalate with clear evidence.'],
  ['Penetration Tester','Cybersecurity','Ethical Hacker|Pentester','Networking, web security, Linux, scripting, vulnerability assessment','Burp Suite, Nmap, Metasploit, OWASP testing tools','Perform authorized testing, validate findings and write remediation guidance.'],
  ['Application Security Engineer','Cybersecurity','AppSec Engineer','Secure coding, threat modeling, web protocols, code review','SAST, DAST, SCA, OWASP ASVS','Integrate security into the software development lifecycle.'],
  ['Cloud Security Engineer','Cybersecurity','Cloud Security Specialist','IAM, network security, cloud architecture, threat detection','AWS Security Hub, Defender for Cloud, CSPM','Design least-privilege cloud controls and detect misconfiguration.'],
  ['Security Engineer','Cybersecurity','Information Security Engineer','Network security, IAM, cryptography basics, hardening, automation','SIEM, EDR, firewalls, vulnerability scanners','Implement and validate technical security controls.'],
  ['Digital Forensics Analyst','Cybersecurity','DFIR Analyst','Operating systems, evidence handling, file systems, incident response','Autopsy, Volatility, forensic suites','Preserve evidence and document reproducible forensic findings.'],
  ['GRC Analyst','Cybersecurity','Governance Risk Compliance Analyst','Risk assessment, policies, audit evidence, security frameworks','ISO 27001, NIST CSF, GRC platforms','Map controls to evidence and track remediation responsibly.'],
  ['Identity and Access Management Engineer','Cybersecurity','IAM Engineer','Identity lifecycle, SSO, MFA, access governance, scripting','Entra ID, Okta, Keycloak, SAML, OAuth, OIDC','Design secure identity flows and least-privilege access.'],
  ['QA Engineer','Quality Engineering','Quality Assurance Engineer','Test design, SDLC, defect reporting, API and UI testing','Jira, Postman, Playwright, Selenium','Create risk-based test coverage and communicate reproducible defects.'],
  ['Manual Tester','Quality Engineering','Manual QA Tester','Test cases, exploratory testing, requirements analysis, bug reports','Jira, TestRail, browser devtools','Validate user workflows and document clear reproduction steps.'],
  ['Automation Test Engineer','Quality Engineering','QA Automation Engineer','Programming, test architecture, API/UI automation, CI','Playwright, Selenium, Cypress, pytest','Build stable automation suites and reduce flaky tests.'],
  ['Software Development Engineer in Test','Quality Engineering','SDET','Programming, algorithms, test frameworks, APIs, CI/CD','Java, Python, Playwright, REST Assured','Engineer test infrastructure and automation at multiple layers.'],
  ['Performance Test Engineer','Quality Engineering','Load Test Engineer','Performance modeling, protocols, monitoring, scripting','k6, JMeter, Gatling, Grafana','Measure latency, throughput and bottlenecks under representative load.'],
  ['Network Engineer','Infrastructure & Networking','Network Administrator','TCP/IP, routing, switching, DNS, firewalls, troubleshooting','Cisco, Juniper, Wireshark, Linux','Design and troubleshoot secure, resilient networks.'],
  ['System Administrator','Infrastructure & Networking','Systems Administrator','Linux or Windows, identity, backups, patching, scripting','PowerShell, Bash, Active Directory, virtualization','Operate endpoints and servers with automation and recovery discipline.'],
  ['Linux Administrator','Infrastructure & Networking','Linux Systems Administrator','Linux CLI, permissions, processes, networking, shell scripting','Ubuntu, RHEL, systemd, Bash','Manage Linux services, users, logs, packages and security updates.'],
  ['IT Support Engineer','Infrastructure & Networking','Technical Support Engineer|Service Desk Analyst','Troubleshooting, operating systems, networking, customer communication','Windows, Linux, ticketing systems, remote support','Resolve incidents systematically and maintain clear support records.'],
  ['Infrastructure Engineer','Infrastructure & Networking','IT Infrastructure Engineer','Compute, storage, networking, virtualization, automation','VMware, Hyper-V, Linux, cloud platforms','Design and maintain reliable infrastructure services.'],
  ['Solutions Architect','Architecture & Consulting','Technical Solutions Architect','Architecture, integration, security, requirements, communication','Cloud platforms, APIs, architecture diagrams','Translate business constraints into secure, maintainable technical designs.'],
  ['Enterprise Architect','Architecture & Consulting','IT Enterprise Architect','Business capability mapping, architecture governance, integration','TOGAF concepts, architecture repositories','Align technology roadmaps with organizational goals and constraints.'],
  ['Technical Consultant','Architecture & Consulting','IT Consultant','Discovery, technical analysis, solution design, stakeholder communication','Cloud, ERP, CRM and integration platforms','Assess client needs and deliver practical, supportable solutions.'],
  ['IT Project Manager','Product & Project','Technical Project Manager','Planning, risk, scope, delivery, stakeholder communication','Jira, MS Project, Agile tools','Manage delivery plans, dependencies, risks and outcomes.'],
  ['Product Manager','Product & Project','Technical Product Manager','Product discovery, prioritization, metrics, communication','Jira, analytics tools, roadmapping tools','Connect user needs, business outcomes and delivery decisions.'],
  ['Scrum Master','Product & Project','Agile Delivery Lead','Agile facilitation, coaching, impediment removal, team dynamics','Jira, Azure DevOps, Miro','Facilitate effective team practices and continuous improvement.'],
  ['UI Designer','UX & Design','User Interface Designer','Visual hierarchy, typography, layout, design systems','Figma, Adobe tools','Create consistent interfaces with accessible visual systems.'],
  ['UX Designer','UX & Design','User Experience Designer','User research, information architecture, interaction design, prototyping','Figma, FigJam, usability testing tools','Design and validate user journeys using research evidence.'],
  ['Product Designer','UX & Design','Digital Product Designer','UX research, interaction, visual design, prototyping','Figma, design systems, analytics','Own end-to-end product experience from discovery to iteration.'],
  ['UX Researcher','UX & Design','User Researcher','Research methods, interviewing, synthesis, usability testing','Dovetail, Figma, survey tools','Generate actionable insights while managing research bias.'],
  ['Technical Writer','Technical Communication','API Documentation Writer','Clear writing, information architecture, technical comprehension','Markdown, docs-as-code, OpenAPI, Git','Produce accurate, task-oriented technical documentation.'],
  ['API Developer','Software Development','API Engineer','HTTP, REST, auth, schema design, testing, security','OpenAPI, Postman, Node.js, Spring','Design predictable, versioned and secure APIs.'],
  ['Blockchain Developer','Specialized Engineering','Web3 Developer','Programming, cryptography basics, distributed systems, smart contracts','Solidity, EVM, Foundry, Hardhat','Build and test smart contracts with security-first practices.'],
  ['IoT Engineer','Specialized Engineering','Internet of Things Engineer','Embedded programming, networking, sensors, protocols, security','MQTT, ESP32, Arduino, cloud IoT','Build secure device-to-cloud systems and handle connectivity constraints.'],
  ['Robotics Software Engineer','Specialized Engineering','Robotics Developer','C++, Python, control systems, perception, mathematics','ROS 2, Gazebo, OpenCV','Build and test robotics software in simulation and hardware contexts.'],
  ['ERP Developer','Enterprise Applications','SAP Developer|Oracle ERP Developer','Business processes, SQL, integration, enterprise application development','SAP ABAP, Oracle, APIs','Extend enterprise systems with controlled integrations and testing.'],
  ['Salesforce Developer','Enterprise Applications','CRM Developer','Apex, JavaScript, data modeling, APIs, security','Salesforce, Lightning, SOQL','Build secure CRM customizations and integrations.'],
  ['SAP Consultant','Enterprise Applications','SAP Functional Consultant','Business process analysis, ERP configuration, requirements','SAP modules, SAP Activate','Configure enterprise workflows and validate business outcomes.'],
  ['RPA Developer','Automation','Robotic Process Automation Developer','Process analysis, scripting, exception handling, APIs','UiPath, Power Automate, Automation Anywhere','Automate stable processes with monitoring and exception handling.'],
  ['IT Auditor','Cybersecurity','Technology Auditor','IT controls, risk, evidence, governance, systems understanding','COBIT, ISO 27001, audit platforms','Evaluate controls and document evidence-based findings.'],
  ['Data Quality Analyst','Data & Analytics','Data Quality Engineer Analyst','SQL, profiling, validation rules, statistics, data governance','Great Expectations, dbt tests, SQL','Define and monitor measurable data quality checks.'],
  ['Data Visualization Developer','Data & Analytics','Visualization Specialist','Data storytelling, SQL, dashboard UX, analytics','Tableau, Power BI, D3.js','Build clear, accurate visual narratives for decision-makers.'],
  ['Research Data Analyst','Data & Analytics','Research Analyst','Statistics, data cleaning, research methods, reproducibility','R, Python, SPSS, Excel','Analyze datasets with transparent methods and limitations.'],
  ['Quantitative Analyst','Data & Analytics','Quant Analyst','Probability, statistics, linear algebra, programming','Python, R, SQL, numerical libraries','Build and validate quantitative models with careful assumptions.'],
  ['Computer Systems Analyst','Architecture & Consulting','Systems Analyst','Requirements, systems modeling, SQL, process analysis','UML, BPMN, Jira, SQL','Analyze system workflows and specify practical improvements.'],
  ['IT Business Systems Analyst','Architecture & Consulting','Business Systems Analyst','Requirements, integrations, process mapping, testing','Jira, Confluence, SQL, BPMN','Bridge business stakeholders and technical delivery teams.'],
  ['Technical Account Manager','Product & Project','TAM','Technical troubleshooting, communication, customer success, cloud basics','CRM, observability tools, cloud consoles','Help customers adopt technical products and resolve complex issues.'],
  ['Solutions Engineer','Architecture & Consulting','Sales Engineer','APIs, demos, discovery, architecture, communication','Cloud platforms, Postman, CRM','Demonstrate technical fit and validate solutions against requirements.'],
  ['Observability Engineer','Cloud & DevOps','Monitoring Engineer','Metrics, logs, traces, distributed systems, automation','OpenTelemetry, Prometheus, Grafana, Loki','Instrument services and make operational behavior diagnosable.'],
  ['FinOps Analyst','Cloud & DevOps','Cloud Cost Analyst','Cloud billing, cost modeling, data analysis, governance','AWS Cost Explorer, Azure Cost Management, BigQuery','Analyze cloud spend and recommend measurable optimization.'],
  ['Privacy Engineer','Cybersecurity','Data Privacy Engineer','Privacy principles, data flows, access controls, secure design','Privacy tooling, cloud security, data catalogs','Embed privacy controls and support responsible data handling.'],
  ['Threat Intelligence Analyst','Cybersecurity','Cyber Threat Analyst','Threat research, OSINT, malware basics, analysis, reporting','MITRE ATT&CK, SIEM, threat intel platforms','Assess threat reporting and communicate confidence and context.'],
  ['Malware Analyst','Cybersecurity','Malware Research Analyst','Operating systems, assembly basics, reverse engineering, scripting','Ghidra, IDA, debuggers, sandboxes','Analyze malicious software safely in authorized isolated environments.'],
  ['Firmware Engineer','Software Development','Embedded Firmware Developer','C, microcontrollers, peripherals, RTOS, debugging','STM32, ESP-IDF, JTAG, logic analyzers','Develop reliable low-level software for constrained devices.'],
  ['AR/VR Developer','Specialized Engineering','XR Developer','3D math, interaction design, graphics programming','Unity, Unreal, OpenXR','Build accessible immersive experiences and optimize runtime performance.'],
  ['Graphics Programmer','Specialized Engineering','Rendering Engineer','Linear algebra, graphics pipelines, shaders, C++','Vulkan, DirectX, OpenGL, GLSL','Implement and profile rendering systems.'],
  ['Search Engineer','Software Development','Information Retrieval Engineer','Algorithms, ranking, NLP, data structures, evaluation','Elasticsearch, OpenSearch, Lucene','Build search and ranking systems with measurable relevance.'],
  ['Integration Engineer','Software Development','Systems Integration Engineer','APIs, messaging, data formats, networking, debugging','Kafka, MuleSoft, Boomi, REST, GraphQL','Connect systems reliably with observability and failure handling.'],
  ['Technical Recruiter - IT','Technology Operations','IT Recruiter','Technical role literacy, sourcing, interviewing, communication','ATS, LinkedIn Recruiter, spreadsheets','Assess role requirements fairly and communicate hiring processes.'],
  ['IT Trainer','Technology Operations','Technical Instructor','Subject expertise, instructional design, communication','LMS platforms, labs, authoring tools','Create measurable learning experiences and practical assessments.']
];

export const CAREER_ROLES: CareerRole[] = roleRows.map(([title, category, aliases, coreSkills, tools, entryFocus]) => ({
  title, category, aliases: aliases.split('|'), coreSkills: coreSkills.split(', ').map((v) => v.trim()),
  tools: tools.split(', ').map((v) => v.trim()), entryFocus
}));

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function resolveCareerRole(query: string) {
  const normalized = normalize(query);
  if (!normalized) return null;
  const exact = CAREER_ROLES.find((role) => [role.title, ...role.aliases].some((name) => normalize(name) === normalized));
  if (exact) return exact;
  const partial = CAREER_ROLES.find((role) => [role.title, ...role.aliases].some((name) => {
    const candidate = normalize(name);
    return candidate.length > 4 && (normalized.includes(candidate) || candidate.includes(normalized));
  }));
  return partial ?? null;
}

export function careerRoleContext(query: string) {
  const role = resolveCareerRole(query);
  if (!role) return `The requested role is not in the curated role index. Treat the user-entered title as valid if it is plausibly an IT/technology role. Infer responsibilities cautiously, state assumptions, and ask for a job description when specifics materially vary. Do not force-fit it to a different role.`;
  return `Curated role reference: ${role.title} (${role.category}). Core skills: ${role.coreSkills.join(', ')}. Common tools/technologies: ${role.tools.join(', ')}. Entry-level focus: ${role.entryFocus}. Use this as a baseline, not a universal employer requirement; adapt to the user's level and any supplied job description.`;
}
