#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DubIamStack } from '../lib/iam-stack';
import { DubVpcStack } from '../lib/vpc-stack';
import { DubAppStack } from '../lib/app-stack';
import { DubDbStack } from '../lib/db-stack';

const app = new cdk.App();

const env = { 
  account: process.env.CDK_DEFAULT_ACCOUNT, 
  region: process.env.CDK_DEFAULT_REGION 
};

const iamStack = new DubIamStack(app, 'DubIamStack', { env });

const vpcStack = new DubVpcStack(app, 'DubVpcStack', { env });

const appStack = new DubAppStack(app, 'DubAppStack', {
  env,
  vpc: vpcStack.vpc,
  role: iamStack.role,
});

const dbStack = new DubDbStack(app, 'DubDbStack', { env });

appStack.addDependency(vpcStack);
appStack.addDependency(iamStack);
