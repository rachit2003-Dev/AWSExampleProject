import * as cdk from 'aws-cdk-lib';
import * as autoscaling from 'aws-cdk-lib/aws-autoscaling';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import { Construct } from 'constructs';

interface DubAppStackProps extends cdk.StackProps {
  vpc: ec2.IVpc;
  role: iam.IRole;
}

export class DubAppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: DubAppStackProps) {
    super(scope, id, props);

    const { vpc, role } = props;

    const asg = new autoscaling.AutoScalingGroup(this, 'DubASG', {
      vpc,
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.MICRO),
      machineImage: ec2.MachineImage.latestAmazonLinux2023(),
      role: role,
      minCapacity: 3,
      maxCapacity: 3,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
    });

    asg.addUserData(
      'yum install -y httpd',
      'systemctl start httpd',
      'systemctl enable httpd',
      'echo "Hello from Dub App" > /var/www/html/index.html'
    );

    const alb = new elbv2.ApplicationLoadBalancer(this, 'DubALB', {
      vpc,
      internetFacing: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      loadBalancerName: 'DubALB',
    });

    const listener = alb.addListener('DubListener', {
      port: 80,
      open: true,
    });

    listener.addTargets('DubASGTarget', {
      port: 80,
      targets: [asg],
      healthCheck: {
        path: '/',
      },
    });

    const queue = new sqs.Queue(this, 'DubQueue', {
      queueName: 'DubQueue',
      visibilityTimeout: cdk.Duration.seconds(300),
    });

    const topic = new sns.Topic(this, 'DubTopic', {
      topicName: 'DubTopic',
    });

    const bucket = new s3.Bucket(this, 'DubAppBucket', {
      bucketName: `dub-app-bucket-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const dashboard = new cloudwatch.Dashboard(this, 'DubDashboard', {
      dashboardName: 'DubAppStackDashboard',
    });

    dashboard.addWidgets(new cloudwatch.GraphWidget({
      title: 'Dub ASG CPU Utilization',
      left: [new cloudwatch.Metric({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionsMap: {
          AutoScalingGroupName: asg.autoScalingGroupName,
        },
        statistic: 'Average',
        period: cdk.Duration.minutes(1),
      })],
    }));

    const zone = new route53.PrivateHostedZone(this, 'DubPrivateZone', {
      zoneName: 'dub.internal',
      vpc,
    });

    new route53.ARecord(this, 'DubAlbAliasRecord', {
      zone,
      recordName: 'app',
      target: route53.RecordTarget.fromAlias(new targets.LoadBalancerTarget(alb)),
    });

    new cdk.CfnOutput(this, 'DubAlbDnsUrl', {
      value: `http://${alb.loadBalancerDnsName}`,
      description: 'The URL of the Dub Application Load Balancer',
    });
  }
}
