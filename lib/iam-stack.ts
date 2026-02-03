import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

export class DubIamStack extends cdk.Stack {
  public readonly role: iam.IRole;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.role = new iam.Role(this, 'DubEc2Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      description: 'Role for EC2 instances in DubAppStack',
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore'),
      ],
    });

    const customPolicy = new iam.Policy(this, 'DubCustomPolicy', {
      statements: [
        new iam.PolicyStatement({
          actions: ['s3:ListBucket'],
          resources: ['*'],
        }),
        new iam.PolicyStatement({
          actions: ['dynamodb:PutItem'],
          resources: ['*'],
        }),
      ],
    });

    this.role.attachInlinePolicy(customPolicy);

    new cdk.CfnOutput(this, 'DubRoleArn', {
      value: this.role.roleArn,
      description: 'The ARN of the Dub IAM Role',
      exportName: 'DubRoleArn',
    });
  }
}
